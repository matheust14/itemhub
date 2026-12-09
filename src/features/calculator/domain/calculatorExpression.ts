const INVALID_EXPRESSION = "Expressão inválida.";
const OPERATORS = new Set(["+", "-", "×", "÷", "%"]);

export function appendCalculatorInput(display: string, character: string, hasCalculated: boolean): string {
  const isOperator = OPERATORS.has(character);
  const current = display === "Erro" ? "0" : display;

  if (hasCalculated && !isOperator) return character === "." ? "0." : character;

  if (!isOperator) {
    if (character === ".") {
      const parts = current.split(/[+\-×÷%]/);
      const currentNumber = parts[parts.length - 1] || "";
      if (currentNumber.includes(".")) return current;
      return current === "0" ? "0." : `${current}.`;
    }
    return current === "0" ? character : `${current}${character}`;
  }

  if (current === "0") return character === "-" ? "-" : current;

  const lastCharacter = current.slice(-1);
  if (lastCharacter && OPERATORS.has(lastCharacter)) {
    const hasTrailingUnaryMinus =
      lastCharacter === "-" && current.length > 1 && OPERATORS.has(current.slice(-2, -1));
    if (hasTrailingUnaryMinus) {
      if (character === "-") return current;
      const expressionWithoutUnaryMinus = current.slice(0, -1);
      return `${expressionWithoutUnaryMinus.slice(0, -1)}${character}`;
    }
    if (character === "-" && lastCharacter !== "-") return `${current}-`;
    return current.length > 1 ? `${current.slice(0, -1)}${character}` : current;
  }

  return `${current}${character}`;
}

export function backspaceCalculatorInput(display: string, hasCalculated: boolean): string {
  if (hasCalculated || display === "Erro") return "0";
  if (display.length <= 1) return "0";
  const next = display.slice(0, -1);
  return next === "-" ? "0" : next;
}

export function evaluateExpression(expression: string): number {
  const source = expression.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  let position = 0;

  const parseNumber = (): number => {
    const start = position;
    let hasDigit = false;
    let hasDecimal = false;

    while (position < source.length) {
      const character = source[position];
      if (character >= "0" && character <= "9") {
        hasDigit = true;
        position += 1;
      } else if (character === "." && !hasDecimal) {
        hasDecimal = true;
        position += 1;
      } else {
        break;
      }
    }

    if (!hasDigit) throw new Error(INVALID_EXPRESSION);
    const value = Number(source.slice(start, position));
    if (!Number.isFinite(value)) throw new Error("Número fora do intervalo permitido.");
    return value;
  };

  const parseUnary = (): number => {
    if (source[position] === "+") {
      position += 1;
      return parseUnary();
    }
    if (source[position] === "-") {
      position += 1;
      return -parseUnary();
    }
    return parseNumber();
  };

  const parseTerm = (): number => {
    let value = parseUnary();

    while (source[position] === "*" || source[position] === "/" || source[position] === "%") {
      const operator = source[position];
      position += 1;
      const right = parseUnary();

      if ((operator === "/" || operator === "%") && right === 0) {
        throw new Error(
          operator === "/" ? "Não é possível dividir por zero." : "Não é possível calcular o resto por zero."
        );
      }

      if (operator === "*") value *= right;
      else if (operator === "/") value /= right;
      else value %= right;

      if (!Number.isFinite(value)) throw new Error("Resultado fora do intervalo permitido.");
    }

    return value;
  };

  const parseExpression = (): number => {
    let value = parseTerm();

    while (source[position] === "+" || source[position] === "-") {
      const operator = source[position];
      position += 1;
      const right = parseTerm();
      value = operator === "+" ? value + right : value - right;
      if (!Number.isFinite(value)) throw new Error("Resultado fora do intervalo permitido.");
    }

    return value;
  };

  if (!source) throw new Error(INVALID_EXPRESSION);

  const result = parseExpression();
  if (position !== source.length) throw new Error(INVALID_EXPRESSION);
  return result;
}
