import assert from "node:assert/strict";
import test from "node:test";

import { calculateItemStatus } from "../src/shared/utils/itemStatus.ts";

test("calcula o status do item a partir de quantidade e estoque mínimo", () => {
  assert.equal(calculateItemStatus(0, 5), "INDISPONIVEL");
  assert.equal(calculateItemStatus(3, 5), "ESTOQUE_BAIXO");
  assert.equal(calculateItemStatus(5, 5), "ESTOQUE_BAIXO");
  assert.equal(calculateItemStatus(6, 5), "DISPONIVEL");
  assert.equal(calculateItemStatus(0, 5, "INATIVO"), "INATIVO");
});
