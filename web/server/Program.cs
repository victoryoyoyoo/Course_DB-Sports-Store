using Microsoft.Data.SqlClient;
using Microsoft.Extensions.FileProviders;
using SportsShop;

var builder = WebApplication.CreateBuilder(args);
var siteRoot = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, ".."));
var connection = await ShopRepository.PickServerAsync(builder.Configuration.GetConnectionString("Shop")!, Environment.GetEnvironmentVariable("SHOP_SERVERS"));
var repo = new ShopRepository(connection);
try
{
    if (await repo.IsMissingAsync()) await repo.ResetAsync(Path.Combine(siteRoot, "database"));
}
catch (SqlException ex)
{
    Console.WriteLine("SQL Server: " + ex.Message);
}
var app = builder.Build();

var files = new PhysicalFileProvider(siteRoot);
app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = files });
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = files,
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache",
});

const int Seats = 16;
var seats = new SemaphoreSlim(Seats);
var resetting = new SemaphoreSlim(1);
async Task<IResult> Run(Func<Task<object?>> action)
{
    await seats.WaitAsync();
    try
    {
        var result = await action();
        return result is null ? Results.NoContent() : Results.Ok(result);
    }
    catch (ShopException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
    catch (SqlException ex) when (ex.Errors.Cast<SqlError>().Any(e => e.Number == 50000))
    {
        return Results.BadRequest(new { error = ex.Errors.Cast<SqlError>().First(e => e.Number == 50000).Message });
    }
    catch (SqlException ex)
    {
        app.Logger.LogError(ex, "SQL error");
        return Results.Problem(statusCode: 500, title: "資料庫發生錯誤", extensions: new Dictionary<string, object?> { ["error"] = "資料庫發生錯誤，請稍後再試。" });
    }
    finally
    {
        seats.Release();
    }
}

var api = app.MapGroup("/api");
api.MapGet("/health", async () => await repo.CanConnectAsync() ? Results.Ok(new { ok = true }) : Results.StatusCode(503));
api.MapGet("/all", () => Run(async () => await repo.LoadAllAsync()));

api.MapPost("/products", (ProductInput p) => Run(async () => await repo.SaveProductAsync(p with { Id = null })));
api.MapPut("/products/{id}", (string id, ProductInput p) => Run(async () => await repo.SaveProductAsync(p with { Id = id })));
api.MapDelete("/products/{id}", (string id) => Run(async () => await repo.DeleteProductAsync(id)));

api.MapPost("/customers", (CustomerInput c) => Run(async () => await repo.SaveCustomerAsync(c with { Id = null })));
api.MapPut("/customers/{id}", (string id, CustomerInput c) => Run(async () => await repo.SaveCustomerAsync(c with { Id = id })));
api.MapDelete("/customers/{id}", (string id) => Run(async () => { await repo.DeleteCustomerAsync(id); return null; }));

api.MapPost("/orders", (OrderInput o) => Run(async () => await repo.CreateOrderAsync(o)));
api.MapMethods("/orders/{id}", ["PATCH"], (string id, StatusInput s) => Run(async () => { await repo.UpdateOrderStatusAsync(id, s.Status); return null; }));
api.MapGet("/orders/{id}/history", (string id) => Run(async () => await repo.LoadOrderHistoryAsync(id)));
api.MapDelete("/orders/{id}", (string id) => Run(async () => { await repo.DeleteOrderAsync(id); return null; }));

api.MapGet("/search/customers", (string? q) => Run(async () => await repo.SearchCustomersAsync(q ?? "")));
api.MapGet("/search/products", (string? q) => Run(async () => await repo.SearchProductsAsync(q ?? "")));
api.MapGet("/search/orders", (string? q, string? status) => Run(async () => await repo.SearchOrdersAsync(q ?? "", status ?? "")));
api.MapGet("/code/{name}", (string name) => Run(async () => await repo.LoadCodeAsync(name)));
api.MapGet("/views/{name}", (string name) => Run(async () => await repo.LoadViewAsync(name)));
api.MapGet("/tables", () => Run(async () => await repo.LoadTablesAsync()));
api.MapGet("/triggers", () => Run(async () => await repo.LoadTriggersAsync()));
api.MapPost("/procs/{name}", (string name, Dictionary<string, string?> input) => Run(async () => await repo.RunProcAsync(name, input)));

api.MapPost("/reset", async () =>
{
    await resetting.WaitAsync();
    for (var i = 1; i < Seats; i++) await seats.WaitAsync();
    try
    {
        return await Run(async () => { await repo.ResetAsync(Path.Combine(siteRoot, "database")); return null; });
    }
    finally
    {
        seats.Release(Seats - 1);
        resetting.Release();
    }
});

app.Run();
