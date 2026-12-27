import test from "node:test";
import assert from "node:assert/strict";
import { clean } from "../lib/ai.js";
import { cvLines } from "../lib/redact.js";
test("Retain periods, amounts and mixed evidence after both filters",()=>{
  const line = "2019 - 2022 omzet Rp 150000000 dan Rp 62123456789";
  assert.equal(clean(line),line);
  const input = [line,"SQL 0812-0000-0000","Telepon (021) 555-0100","Email: abc@example.org"];
  assert.deepEqual(cvLines(cvLines(input)),[line,"SQL [disamarkan]"]);
});
test("Mask mobile, landline and international prefixes",()=>{
  for (const s of ["081200000000","+62 812 0000 0000","6281200000000","(021) 555-0100","+1 (202) 555-0100","0044 20 7946 0000"]){
    assert.equal(clean(s),"[disamarkan]");
  }
});
