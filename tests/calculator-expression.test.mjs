import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(
  new URL("../src/features/calculator/domain/calculatorExpression.ts", import.meta.url),
  "utf8"
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const calculatorModule = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);
const { appendCalculatorInput, backspaceCalculatorInput, evaluateExpression } = calculatorModule;

test("respects arithmetic precedence and calculator operators", () => {
  assert.equal(evaluateExpression("2+3×4"), 14);
  assert.equal(evaluateExpression("20÷5+1"), 5);
  assert.equal(evaluateExpression("10%3"), 1);
});

test("handles decimals and unary signs", () => {
  assert.equal(evaluateExpression("0.5+0.25"), 0.75);
  assert.equal(evaluateExpression("-3×4"), -12);
  assert.equal(evaluateExpression("1--2"), 3);
});

test("starts a fresh entry after a result and validates keypad input", () => {
  assert.equal(appendCalculatorInput("5", "4", true), "4");
  assert.equal(appendCalculatorInput("5", "+", true), "5+");
  assert.equal(appendCalculatorInput("1.2", ".", false), "1.2");
  assert.equal(appendCalculatorInput("0", "×", false), "0");
  assert.equal(appendCalculatorInput("5×", "-", false), "5×-");
  assert.equal(appendCalculatorInput("5×-", "+", false), "5+");
  assert.equal(backspaceCalculatorInput("12", false), "1");
  assert.equal(backspaceCalculatorInput("12", true), "0");
});

test("rejects incomplete, malformed, and non-finite expressions", () => {
  for (const expression of ["", "2+", "1..2", "2÷0", "1e309", "2+globalThis.process.exit()"]) {
    assert.throws(() => evaluateExpression(expression), Error, expression);
  }
});
