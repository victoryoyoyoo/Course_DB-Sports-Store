using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace SportsShop;

public class ShopRepository(string connectionString)
{
    static readonly string[] Payments = ["信用卡", "貨到付款", "ATM 轉帳"];
    static readonly Regex PhonePattern = new(@"^09\d{2}-?\d{3}-?\d{3}$");

    async Task<SqlConnection> OpenAsync()
    {
        var conn = new SqlConnection(connectionString);
        await conn.OpenAsync();
        return conn;
    }

    static async Task<bool> CanOpenAsync(string connection, string database)
    {
        try
        {
            await using var conn = new SqlConnection(new SqlConnectionStringBuilder(connection) { InitialCatalog = database, ConnectTimeout = 4 }.ConnectionString);
            await conn.OpenAsync();
            return true;
        }
        catch (SqlException)
        {
            return false;
        }
    }

    public static async Task<string> PickServerAsync(string connection, string? servers)
    {
        foreach (var server in (servers ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var candidate = new SqlConnectionStringBuilder(connection) { DataSource = server }.ConnectionString;
            if (await CanOpenAsync(candidate, "master")) return candidate;
        }
        return connection;
    }

    public Task<bool> CanConnectAsync() => CanOpenAsync(connectionString, new SqlConnectionStringBuilder(connectionString).InitialCatalog);

    public async Task<bool> IsMissingAsync()
    {
        var shop = new SqlConnectionStringBuilder(connectionString);
        await using var conn = new SqlConnection(new SqlConnectionStringBuilder(connectionString) { InitialCatalog = "master", ConnectTimeout = 4 }.ConnectionString);
        await conn.OpenAsync();
        return await Command(conn, "SELECT DB_ID(@名稱)", null, ("@名稱", shop.InitialCatalog)).ExecuteScalarAsync() is DBNull or null;
    }

    static SqlCommand Command(SqlConnection conn, string sql, SqlTransaction? tx = null, params (string Name, object? Value)[] args)
    {
        var cmd = new SqlCommand(sql, conn, tx);
        foreach (var (name, value) in args) cmd.Parameters.AddWithValue(name, value ?? DBNull.Value);
        return cmd;
    }

    public async Task<object> LoadAllAsync()
    {
        await using var conn = await OpenAsync();

        var sizes = new Dictionary<string, List<string>>();
        await using (var r = await Command(conn, "SELECT 商品編號, 尺寸 FROM 商品尺寸 ORDER BY 商品編號, 排序").ExecuteReaderAsync())
            while (await r.ReadAsync())
            {
                var id = r.GetString(0);
                if (!sizes.ContainsKey(id)) sizes[id] = [];
                sizes[id].Add(r.GetString(1));
            }

        var products = new List<Product>();
        const string productSql = """
            SELECT 商品.商品編號, 商品.圖片代碼, 商品.商品名稱, 分類.分類名稱, 商品.定價, 商品.說明, 商品.上架
            FROM 商品 JOIN 分類 ON 分類.分類編號 = 商品.分類編號
            ORDER BY 商品.商品編號
            """;
        await using (var r = await Command(conn, productSql).ExecuteReaderAsync())
            while (await r.ReadAsync())
            {
                var id = r.GetString(0);
                products.Add(new Product(id, r.GetString(1), r.GetString(2), r.GetString(3), r.GetInt32(4),
                    sizes.GetValueOrDefault(id, []), r.IsDBNull(5) ? null : r.GetString(5), r.GetBoolean(6)));
            }

        var customers = new List<Customer>();
        await using (var r = await Command(conn, "SELECT 顧客編號, 電子郵件, 手機, 縣市, 加入日期 FROM 顧客 ORDER BY 顧客編號").ExecuteReaderAsync())
            while (await r.ReadAsync())
                customers.Add(new Customer(r.GetString(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetDateTime(4).ToString("yyyy-MM-dd")));

        var items = new Dictionary<string, List<OrderItem>>();
        await using (var r = await Command(conn, "SELECT 訂單編號, 商品編號, 顏色代碼, 尺寸, 數量, 成交單價 FROM 訂單明細 ORDER BY 訂單編號, 項次").ExecuteReaderAsync())
            while (await r.ReadAsync())
            {
                var id = r.GetString(0);
                if (!items.ContainsKey(id)) items[id] = [];
                items[id].Add(new OrderItem(r.GetString(1), r.GetString(2), r.GetString(3), r.GetInt32(4), r.GetInt32(5)));
            }

        var orders = new List<Order>();
        const string orderSql = "SELECT 訂單編號, 顧客編號, 訂購日期, 狀態, 付款方式, 收件電話, 收件縣市, 收件地址, 備註 FROM 訂單";
        await using (var r = await Command(conn, orderSql).ExecuteReaderAsync())
            while (await r.ReadAsync())
            {
                var id = r.GetString(0);
                string? Text(int i) => r.IsDBNull(i) ? null : r.GetString(i);
                orders.Add(new Order(id, r.GetString(1), r.GetDateTime(2).ToString("yyyy-MM-dd"), r.GetString(3), r.GetString(4),
                    Text(5), r.GetString(6), Text(7), Text(8), items.GetValueOrDefault(id, [])));
            }

        return new { products, customers, orders };
    }

    static string NextId(SqlConnection conn, SqlTransaction tx, string table, string column, string prefix, int width)
    {
        var sql = $"SELECT ISNULL(MAX(CAST(SUBSTRING({column}, 2, 10) AS INT)), 0) + 1 FROM {table} WITH (UPDLOCK, HOLDLOCK)";
        var next = (int)Command(conn, sql, tx).ExecuteScalar()!;
        return prefix + next.ToString().PadLeft(width, '0');
    }

    static void CheckProduct(ProductInput p)
    {
        if (string.IsNullOrWhiteSpace(p.Name)) throw new ShopException("請填商品名稱。");
        if (p.Price <= 0) throw new ShopException("價格要大於 0。");
        if (p.Sizes.Count == 0) throw new ShopException("至少要有一個尺寸。");
    }

    public async Task<Product> SaveProductAsync(ProductInput p)
    {
        CheckProduct(p);
        await using var conn = await OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();
        var categoryId = await Command(conn, "SELECT 分類編號 FROM 分類 WHERE 分類名稱 = @分類名稱", tx, ("@分類名稱", p.Category)).ExecuteScalarAsync()
            ?? throw new ShopException("沒有這個分類。");
        var id = p.Id;
        if (id is null)
        {
            id = NextId(conn, tx, "商品", "商品編號", "P", 2);
            const string insert = """
                INSERT INTO 商品 (商品編號, 商品名稱, 分類編號, 定價, 圖片代碼, 說明, 上架)
                VALUES (@商品編號, @商品名稱, @分類編號, @定價, @圖片代碼, @說明, @上架)
                """;
            await Command(conn, insert, tx, ("@商品編號", id), ("@商品名稱", p.Name), ("@分類編號", categoryId), ("@定價", p.Price),
                ("@圖片代碼", p.Key), ("@說明", p.Description), ("@上架", p.Active)).ExecuteNonQueryAsync();
        }
        else
        {
            const string update = """
                UPDATE 商品
                SET 商品名稱 = @商品名稱, 分類編號 = @分類編號, 定價 = @定價, 圖片代碼 = @圖片代碼, 說明 = @說明, 上架 = @上架
                WHERE 商品編號 = @商品編號
                """;
            var rows = await Command(conn, update, tx, ("@商品編號", id), ("@商品名稱", p.Name), ("@分類編號", categoryId), ("@定價", p.Price),
                ("@圖片代碼", p.Key), ("@說明", p.Description), ("@上架", p.Active)).ExecuteNonQueryAsync();
            if (rows == 0) throw new ShopException("找不到這個商品。");
            await Command(conn, "DELETE FROM 商品尺寸 WHERE 商品編號 = @商品編號", tx, ("@商品編號", id)).ExecuteNonQueryAsync();
        }
        for (var i = 0; i < p.Sizes.Count; i++)
            await Command(conn, "INSERT INTO 商品尺寸 (商品編號, 尺寸, 排序) VALUES (@商品編號, @尺寸, @排序)", tx,
                ("@商品編號", id), ("@尺寸", p.Sizes[i]), ("@排序", i + 1)).ExecuteNonQueryAsync();
        await tx.CommitAsync();
        return new Product(id, p.Key, p.Name, p.Category, p.Price, p.Sizes, p.Description, p.Active);
    }

    static SqlCommand Proc(SqlConnection conn, string name, params (string Name, object? Value)[] args)
    {
        var cmd = Command(conn, name, null, args);
        cmd.CommandType = System.Data.CommandType.StoredProcedure;
        cmd.Parameters.Add(new SqlParameter("@RETURN_VALUE", System.Data.SqlDbType.Int) { Direction = System.Data.ParameterDirection.ReturnValue });
        return cmd;
    }

    static int ReturnValue(SqlCommand cmd) => (int)cmd.Parameters["@RETURN_VALUE"].Value;

    public async Task<object> DeleteProductAsync(string id)
    {
        await using var conn = await OpenAsync();
        await using var cmd = Proc(conn, "刪除商品_PROC", ("@商品編號", id));
        await cmd.ExecuteNonQueryAsync();
        return ReturnValue(cmd) switch
        {
            1 => throw new ShopException("找不到這個商品。"),
            2 => new { result = "hidden" },
            _ => new { result = "deleted" },
        };
    }

    public async Task<Customer> SaveCustomerAsync(CustomerInput c)
    {
        if (!c.Email.Contains('@')) throw new ShopException("Email 格式不對。");
        if (!PhonePattern.IsMatch(c.Phone)) throw new ShopException("手機格式不對。");
        await using var conn = await OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();
        var taken = (int)(await Command(conn, "SELECT COUNT(*) FROM 顧客 WHERE 電子郵件 = @電子郵件 AND 顧客編號 <> ISNULL(@顧客編號, '')", tx,
            ("@電子郵件", c.Email), ("@顧客編號", c.Id)).ExecuteScalarAsync())!;
        if (taken > 0) throw new ShopException("這個 Email 已經有人用了。");
        var id = c.Id;
        if (id is null)
        {
            id = NextId(conn, tx, "顧客", "顧客編號", "C", 3);
            await Command(conn, "INSERT INTO 顧客 (顧客編號, 電子郵件, 手機, 縣市) VALUES (@顧客編號, @電子郵件, @手機, @縣市)", tx,
                ("@顧客編號", id), ("@電子郵件", c.Email), ("@手機", c.Phone), ("@縣市", c.City)).ExecuteNonQueryAsync();
        }
        else
        {
            var rows = await Command(conn, "UPDATE 顧客 SET 電子郵件 = @電子郵件, 手機 = @手機, 縣市 = @縣市 WHERE 顧客編號 = @顧客編號", tx,
                ("@顧客編號", id), ("@電子郵件", c.Email), ("@手機", c.Phone), ("@縣市", c.City)).ExecuteNonQueryAsync();
            if (rows == 0) throw new ShopException("找不到這位顧客。");
        }
        var joined = ((DateTime)(await Command(conn, "SELECT 加入日期 FROM 顧客 WHERE 顧客編號 = @顧客編號", tx, ("@顧客編號", id)).ExecuteScalarAsync())!).ToString("yyyy-MM-dd");
        await tx.CommitAsync();
        return new Customer(id, c.Email, c.Phone, c.City, joined);
    }

    public async Task DeleteCustomerAsync(string id)
    {
        await using var conn = await OpenAsync();
        var used = (int)(await Command(conn, "SELECT COUNT(*) FROM 訂單 WHERE 顧客編號 = @顧客編號", null, ("@顧客編號", id)).ExecuteScalarAsync())!;
        if (used > 0) throw new ShopException("這位顧客有訂單紀錄，不能刪除。");
        var rows = await Command(conn, "DELETE FROM 顧客 WHERE 顧客編號 = @顧客編號", null, ("@顧客編號", id)).ExecuteNonQueryAsync();
        if (rows == 0) throw new ShopException("找不到這位顧客。");
    }

    public async Task<Order> CreateOrderAsync(OrderInput o)
    {
        if (o.Items.Count == 0) throw new ShopException("購物車是空的。");
        if (!Payments.Contains(o.Payment)) throw new ShopException("付款方式不對。");
        if (o.Phone is not null && !PhonePattern.IsMatch(o.Phone)) throw new ShopException("手機格式不對。");
        await using var conn = await OpenAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();
        var id = NextId(conn, tx, "訂單", "訂單編號", "O", 5);
        var today = DateTime.Today;
        const string insertOrder = """
            INSERT INTO 訂單 (訂單編號, 顧客編號, 訂購日期, 狀態, 付款方式, 收件電話, 收件縣市, 收件地址, 備註)
            VALUES (@訂單編號, @顧客編號, @訂購日期, N'已成立', @付款方式, @收件電話, @收件縣市, @收件地址, @備註)
            """;
        await Command(conn, insertOrder, tx, ("@訂單編號", id), ("@顧客編號", o.Customer), ("@訂購日期", today), ("@付款方式", o.Payment),
            ("@收件電話", o.Phone), ("@收件縣市", o.City), ("@收件地址", o.Address), ("@備註", o.Note)).ExecuteNonQueryAsync();
        var items = new List<OrderItem>();
        for (var i = 0; i < o.Items.Count; i++)
        {
            var it = o.Items[i];
            var price = await Command(conn, "SELECT 定價 FROM 商品 WHERE 商品編號 = @商品編號", tx, ("@商品編號", it.Product)).ExecuteScalarAsync()
                ?? throw new ShopException($"找不到商品 {it.Product}。");
            const string insertItem = """
                INSERT INTO 訂單明細 (訂單編號, 項次, 商品編號, 顏色代碼, 尺寸, 數量, 成交單價)
                VALUES (@訂單編號, @項次, @商品編號, @顏色代碼, @尺寸, @數量, @成交單價)
                """;
            await Command(conn, insertItem, tx, ("@訂單編號", id), ("@項次", i + 1), ("@商品編號", it.Product), ("@顏色代碼", it.Color),
                ("@尺寸", it.Size), ("@數量", it.Qty), ("@成交單價", price)).ExecuteNonQueryAsync();
            items.Add(it with { Price = (int)price });
        }
        await tx.CommitAsync();
        return new Order(id, o.Customer, today.ToString("yyyy-MM-dd"), "已成立", o.Payment, o.Phone, o.City, o.Address, o.Note, items);
    }

    public async Task UpdateOrderStatusAsync(string id, string status)
    {
        await using var conn = await OpenAsync();
        await using var cmd = Proc(conn, "修改訂單狀態_PROC", ("@訂單編號", id), ("@狀態", status));
        await cmd.ExecuteNonQueryAsync();
        switch (ReturnValue(cmd))
        {
            case 1: throw new ShopException("找不到這筆訂單。");
            case 2: throw new ShopException("沒有這個狀態。");
        }
    }

    public async Task DeleteOrderAsync(string id)
    {
        await using var conn = await OpenAsync();
        var rows = await Command(conn, "DELETE FROM 訂單 WHERE 訂單編號 = @訂單編號", null, ("@訂單編號", id)).ExecuteNonQueryAsync();
        if (rows == 0) throw new ShopException("找不到這筆訂單。");
    }

    static readonly Dictionary<string, string> Views = new()
    {
        ["熱銷商品前五名檢視"] = "SELECT * FROM 熱銷商品前五名檢視 ORDER BY 銷售件數 DESC",
        ["商品銷售檢視"] = "SELECT * FROM 商品銷售檢視 ORDER BY 銷售金額 DESC",
        ["顧客RFM檢視"] = "SELECT TOP 20 * FROM 顧客RFM檢視 ORDER BY 總金額 DESC",
        ["顧客公開資料檢視"] = "SELECT TOP 20 * FROM 顧客公開資料檢視 ORDER BY 顧客編號",
        ["上架商品檢視"] = "SELECT * FROM 上架商品檢視 ORDER BY 商品編號",
        ["訂單金額檢視"] = "SELECT TOP 20 * FROM 訂單金額檢視 ORDER BY 訂購日期 DESC, 訂單編號 DESC",
    };

    public async Task<object> LoadViewAsync(string name)
    {
        if (!Views.TryGetValue(name, out var sql)) throw new ShopException("沒有這個檢視表。");
        await using var conn = await OpenAsync();
        await using var r = await Command(conn, sql).ExecuteReaderAsync();
        var columns = Enumerable.Range(0, r.FieldCount).Select(r.GetName).ToList();
        var rows = new List<object?[]>();
        while (await r.ReadAsync())
            rows.Add(Enumerable.Range(0, r.FieldCount).Select(i => r.IsDBNull(i) ? null : r.GetValue(i) switch { DateTime d => d.ToString("yyyy-MM-dd"), bool b => b ? 1 : 0, var v => v }).ToArray());
        return new { name, sql, columns, rows };
    }

    public Task<object> SearchCustomersAsync(string q) => FindAsync(
        "SELECT * FROM 顧客 WHERE 顧客編號 LIKE @關鍵字 OR 電子郵件 LIKE @關鍵字 OR 縣市 LIKE @關鍵字 ORDER BY 顧客編號",
        ("@關鍵字", $"%{q}%"));

    public Task<object> SearchProductsAsync(string q) => FindAsync(
        "SELECT * FROM 商品 WHERE 商品編號 LIKE @關鍵字 OR 商品名稱 LIKE @關鍵字 ORDER BY 商品編號",
        ("@關鍵字", $"%{q}%"));

    public Task<object> SearchOrdersAsync(string q, string status)
    {
        var where = new List<string>();
        if (q != "") where.Add("(訂單編號 LIKE @關鍵字 OR 顧客編號 LIKE @關鍵字)");
        if (status != "") where.Add("狀態 = @狀態");
        var sql = "SELECT * FROM 訂單" + (where.Count > 0 ? " WHERE " + string.Join(" AND ", where) : "") + " ORDER BY 訂購日期 DESC, 訂單編號 DESC";
        return FindAsync(sql, ("@關鍵字", $"%{q}%"), ("@狀態", status));
    }

    async Task<object> FindAsync(string sql, params (string Name, object? Value)[] args)
    {
        await using var conn = await OpenAsync();
        await using var r = await Command(conn, sql, null, args).ExecuteReaderAsync();
        var ids = new List<string>();
        while (await r.ReadAsync()) ids.Add(r.GetString(0));
        return ids;
    }

    public async Task<object> LoadTablesAsync()
    {
        await using var conn = await OpenAsync();
        const string sql = """
            SELECT sys.tables.name, SUM(sys.partitions.rows)
            FROM sys.tables JOIN sys.partitions ON sys.partitions.object_id = sys.tables.object_id
            WHERE sys.partitions.index_id IN (0, 1)
            GROUP BY sys.tables.name
            """;
        var tables = new Dictionary<string, long>();
        await using (var r = await Command(conn, sql).ExecuteReaderAsync())
            while (await r.ReadAsync()) tables[r.GetString(0)] = r.GetInt64(1);
        async Task<int> Count(string from) => (int)(await Command(conn, $"SELECT COUNT(*) FROM {from}").ExecuteScalarAsync())!;
        return new { tables, views = await Count("sys.views"), procs = await Count("sys.procedures"), triggers = await Count("sys.triggers") };
    }

    public async Task<object> LoadCodeAsync(string name)
    {
        await using var conn = await OpenAsync();
        var code = await Command(conn, "SELECT definition FROM sys.sql_modules WHERE object_id = OBJECT_ID(@名稱)", null, ("@名稱", name)).ExecuteScalarAsync();
        return new { name, code = code as string ?? throw new ShopException("找不到這段程式碼。") };
    }

    public async Task<object> LoadTriggersAsync()
    {
        await using var conn = await OpenAsync();
        const string triggerSql = """
            SELECT name, OBJECT_NAME(parent_id), CASE WHEN is_instead_of_trigger = 1 THEN 'INSTEAD OF' ELSE 'AFTER' END
            FROM sys.triggers WHERE parent_class = 1 ORDER BY name
            """;
        var triggers = new List<object>();
        await using (var r = await Command(conn, triggerSql).ExecuteReaderAsync())
            while (await r.ReadAsync())
                triggers.Add(new { name = r.GetString(0), table = r.GetString(1), type = r.GetString(2) });
        return new { triggers, logs = await ReadLogsAsync(conn, null) };
    }

    public async Task<object> LoadOrderHistoryAsync(string id)
    {
        await using var conn = await OpenAsync();
        return await ReadLogsAsync(conn, id);
    }

    static async Task<List<object>> ReadLogsAsync(SqlConnection conn, string? orderId)
    {
        var sql = orderId is null
            ? "SELECT TOP 20 紀錄編號, 訂單編號, 舊狀態, 新狀態, 修改時間 FROM 訂單狀態紀錄 ORDER BY 紀錄編號 DESC"
            : "SELECT 紀錄編號, 訂單編號, 舊狀態, 新狀態, 修改時間 FROM 訂單狀態紀錄 WHERE 訂單編號 = @訂單編號 ORDER BY 紀錄編號";
        var logs = new List<object>();
        await using var r = await Command(conn, sql, null, ("@訂單編號", orderId)).ExecuteReaderAsync();
        while (await r.ReadAsync())
            logs.Add(new { id = r.GetInt32(0), order = r.GetString(1), from = r.GetString(2), to = r.GetString(3), time = r.GetDateTime(4).ToString("yyyy-MM-dd HH:mm:ss") });
        return logs;
    }

    static readonly Dictionary<int, string> CustomerOrderResults = new() { [0] = "查到訂單", [1] = "沒有這位顧客", [2] = "這位顧客還沒有訂單" };
    static readonly Dictionary<int, string> ProductSalesResults = new() { [0] = "查到了", [1] = "沒有這個商品" };
    static readonly Dictionary<int, string> RepriceResults = new() { [0] = "調價完成", [1] = "沒有這個分類", [2] = "折數要在 0.5 到 1.5 之間" };

    public async Task<object> RunProcAsync(string name, Dictionary<string, string?> input)
    {
        string Arg(string key) => input.GetValueOrDefault(key)?.Trim() is { Length: > 0 } v ? v : throw new ShopException($"請填{key}。");
        await using var conn = await OpenAsync();
        SqlCommand cmd;
        string exec;
        Dictionary<int, string> meaning;
        var outputs = new List<SqlParameter>();
        switch (name)
        {
            case "查詢顧客訂單_PROC":
                var customer = Arg("顧客編號");
                cmd = Proc(conn, name, ("@顧客編號", customer));
                exec = $"DECLARE @結果 INT;\nEXEC @結果 = 查詢顧客訂單_PROC '{customer}';";
                meaning = CustomerOrderResults;
                break;
            case "商品銷售統計_PROC":
                var product = Arg("商品編號");
                cmd = Proc(conn, name, ("@商品編號", product));
                outputs.Add(cmd.Parameters.Add(new SqlParameter("@銷售件數", System.Data.SqlDbType.Int) { Direction = System.Data.ParameterDirection.Output }));
                outputs.Add(cmd.Parameters.Add(new SqlParameter("@銷售金額", System.Data.SqlDbType.Int) { Direction = System.Data.ParameterDirection.Output }));
                exec = $"DECLARE @結果 INT, @件數 INT, @金額 INT;\nEXEC @結果 = 商品銷售統計_PROC '{product}', @件數 OUTPUT, @金額 OUTPUT;";
                meaning = ProductSalesResults;
                break;
            case "分類調價_PROC":
                var category = Arg("分類名稱");
                var rate = input.GetValueOrDefault("折數")?.Trim();
                cmd = Proc(conn, name, ("@分類名稱", category));
                if (!string.IsNullOrEmpty(rate))
                {
                    if (!decimal.TryParse(rate, out var r)) throw new ShopException("折數要填數字，例如 0.9。");
                    cmd.Parameters.Add(new SqlParameter("@折數", System.Data.SqlDbType.Decimal) { Precision = 3, Scale = 2, Value = r });
                }
                outputs.Add(cmd.Parameters.Add(new SqlParameter("@筆數", System.Data.SqlDbType.Int) { Direction = System.Data.ParameterDirection.Output }));
                exec = string.IsNullOrEmpty(rate)
                    ? $"DECLARE @結果 INT, @筆數 INT;\nEXEC @結果 = 分類調價_PROC @分類名稱 = N'{category}', @筆數 = @筆數 OUTPUT;  -- 折數用預設值 0.9"
                    : $"DECLARE @結果 INT, @筆數 INT;\nEXEC @結果 = 分類調價_PROC N'{category}', {rate}, @筆數 OUTPUT;";
                meaning = RepriceResults;
                break;
            default:
                throw new ShopException("沒有這個預存程序。");
        }
        await using (cmd)
        {
            var columns = new List<string>();
            var rows = new List<object?[]>();
            await using (var r = await cmd.ExecuteReaderAsync())
            {
                columns.AddRange(Enumerable.Range(0, r.FieldCount).Select(r.GetName));
                while (await r.ReadAsync())
                    rows.Add(Enumerable.Range(0, r.FieldCount).Select(i => r.IsDBNull(i) ? null : r.GetValue(i) switch { DateTime d => d.ToString("yyyy-MM-dd"), bool b => b ? 1 : 0, var v => v }).ToArray());
            }
            var code = ReturnValue(cmd);
            return new
            {
                name,
                exec,
                returnValue = code,
                meaning = meaning.GetValueOrDefault(code, ""),
                outputs = outputs.Select(o => new { name = o.ParameterName, value = o.Value is DBNull ? null : o.Value }),
                columns,
                rows,
            };
        }
    }

    public async Task ResetAsync(string databaseFolder)
    {
        var master = new SqlConnectionStringBuilder(connectionString) { InitialCatalog = "master" }.ConnectionString;
        foreach (var file in new[] { "01_建立資料表.sql", "02_新增資料.sql", "03_建立檢視表.sql", "07_建立預存程序.sql", "09_建立觸發程序.sql" })
        {
            var script = await File.ReadAllTextAsync(Path.Combine(databaseFolder, file));
            await using var conn = new SqlConnection(master);
            await conn.OpenAsync();
            foreach (var batch in Regex.Split(script, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase))
                if (!string.IsNullOrWhiteSpace(batch))
                    await new SqlCommand(batch, conn) { CommandTimeout = 300 }.ExecuteNonQueryAsync();
        }
    }
}
