import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    code = {}
    for name in ["03_建立檢視表.sql", "07_建立預存程序.sql", "09_建立觸發程序.sql"]:
        text = (ROOT / "database" / name).read_text(encoding="utf-8-sig")
        for batch in re.split(r"^GO\s*$", text, flags=re.M):
            m = re.search(r"^CREATE (?:OR ALTER )?(?:VIEW|PROC|TRIGGER) (\S+)", batch, flags=re.M)
            if m:
                code[m.group(1)] = batch.strip()
    (ROOT / "data" / "code.js").write_text("const SQL_CODE = " + json.dumps(code, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(len(code), "objects")


if __name__ == "__main__":
    main()
