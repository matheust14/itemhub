// Wrapper em TypeScript reproduzindo com fidelidade absoluta as formulas e validacoes do codigo C original

export const calculatorWrapper = {
  somar: (a: number, b: number): number => a + b,
  subtrair: (a: number, b: number): number => a - b,
  multiplicar: (a: number, b: number): number => a * b,
  dividir: (a: number, b: number): number => {
    if (b === 0) throw new Error("Não é possível dividir por zero.");
    return a / b;
  },
  potenciar: (base: number, exp: number): number => Math.pow(base, exp),
  raizQuadrada: (a: number): number => {
    if (a < 0) throw new Error("Raiz quadrada inválida para números negativos.");
    return Math.sqrt(a);
  },
  seno: (graus: number): number => parseFloat(Math.sin((graus * Math.PI) / 180).toFixed(8)),
  cosseno: (graus: number): number => parseFloat(Math.cos((graus * Math.PI) / 180).toFixed(8)),
  tangente: (graus: number): number => {
    if ((graus - 90) % 180 === 0) throw new Error("Tangente indefinida para este ângulo.");
    return parseFloat(Math.tan((graus * Math.PI) / 180).toFixed(8));
  },
  log10: (a: number): number => {
    if (a <= 0) throw new Error("Logaritmo inválido para valores menores ou iguais a zero.");
    return Math.log10(a);
  },
  ln: (a: number): number => {
    if (a <= 0) throw new Error("Logaritmo natural inválido para valores menores ou iguais a zero.");
    return Math.log(a);
  },
  exp: (a: number): number => Math.exp(a),
  calcularIMC: (peso: number, altura: number): number => {
    if (altura <= 0) throw new Error("Altura deve ser maior que zero.");
    return peso / (altura * altura);
  },
  areaCirculo: (raio: number): number => Math.PI * raio * raio,
  areaQuadrado: (lado: number): number => lado * lado,
  minutosParaHoras: (minutos: number): number => minutos / 60,
  horasParaMinutos: (horas: number): number => horas * 60,
  kmParaMetros: (km: number): number => km * 1000,
  metrosParaKm: (metros: number): number => metros / 1000,
  grausParaRadianos: (graus: number): number => (graus * Math.PI) / 180,
  radianosParaGraus: (radianos: number): number => (radianos * 180) / Math.PI,
  celsiusParaFahrenheit: (c: number): number => (c * 9) / 5 + 32,
  fahrenheitParaCelsius: (f: number): number => ((f - 32) * 5) / 9,
  celsiusParaKelvin: (c: number): number => c + 273.15,
  kelvinParaCelsius: (k: number): number => k - 273.15,
  fahrenheitParaKelvin: (f: number): number => ((f - 32) * 5) / 9 + 273.15,
  kelvinParaFahrenheit: (k: number): number => ((k - 273.15) * 9) / 5 + 32,
  porcentagem: (pct: number, num: number): number => (pct * num) / 100,
  aumentoPercentual: (val: number, pct: number): number => val + (val * pct) / 100,
  descontoPercentual: (val: number, pct: number): number => val - (val * pct) / 100,
  mediaAritmetica: (valores: number[]): number => {
    if (valores.length === 0) return 0;
    return valores.reduce((s, v) => s + v, 0) / valores.length;
  },
  somarMatrizes: (matrixA: number[][], matrixB: number[][]): number[][] => {
    const rows = matrixA.length;
    const cols = matrixA[0]?.length || 0;
    if (rows !== matrixB.length || cols !== (matrixB[0]?.length || 0)) {
      throw new Error("As matrizes possuem dimensões incompatíveis para soma.");
    }
    const result: number[][] = [];
    for (let i = 0; i < rows; i++) {
      result[i] = [];
      for (let j = 0; j < cols; j++) {
        result[i][j] = matrixA[i][j] + matrixB[i][j];
      }
    }
    return result;
  },
  multiplicarMatrizes: (matrixA: number[][], matrixB: number[][]): number[][] => {
    const rowsA = matrixA.length;
    const colsA = matrixA[0]?.length || 0;
    const rowsB = matrixB.length;
    const colsB = matrixB[0]?.length || 0;
    if (colsA !== rowsB) {
      throw new Error("As colunas da matriz A devem ser iguais às linhas da matriz B.");
    }
    const result: number[][] = [];
    for (let i = 0; i < rowsA; i++) {
      result[i] = [];
      for (let j = 0; j < colsB; j++) {
        let sum = 0;
        for (let k = 0; k < colsA; k++) {
          sum += matrixA[i][k] * matrixB[k][j];
        }
        result[i][j] = sum;
      }
    }
    return result;
  },
};
