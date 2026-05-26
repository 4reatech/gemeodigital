export function assertFiniteNumber(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number`);
  }
}

export function assertVector(vector, name = "vector") {
  if (!Array.isArray(vector) || vector.length === 0) throw new Error(`${name} must be a non-empty array`);
  vector.forEach((value, index) => assertFiniteNumber(value, `${name}[${index}]`));
}

export function assertMatrix(matrix, name = "matrix") {
  if (!Array.isArray(matrix) || matrix.length === 0 || !Array.isArray(matrix[0])) {
    throw new Error(`${name} must be a non-empty matrix`);
  }
  const cols = matrix[0].length;
  if (cols === 0) throw new Error(`${name} must have at least one column`);
  matrix.forEach((row, r) => {
    if (!Array.isArray(row) || row.length !== cols) throw new Error(`${name} must be rectangular`);
    row.forEach((value, c) => assertFiniteNumber(value, `${name}[${r}][${c}]`));
  });
}

export function eye(size) {
  if (!Number.isInteger(size) || size <= 0) throw new Error("size must be a positive integer");
  return Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (r === c ? 1 : 0)));
}

export function matTranspose(matrix) {
  assertMatrix(matrix, "matrix");
  return matrix[0].map((_, c) => matrix.map((row) => row[c]));
}

export function matAdd(a, b) {
  assertSameShape(a, b);
  return a.map((row, r) => row.map((value, c) => value + b[r][c]));
}

export function matSub(a, b) {
  assertSameShape(a, b);
  return a.map((row, r) => row.map((value, c) => value - b[r][c]));
}

export function matMul(a, b) {
  assertMatrix(a, "a");
  assertMatrix(b, "b");
  if (a[0].length !== b.length) throw new Error("matrix dimensions are not compatible for multiplication");
  const bt = matTranspose(b);
  return a.map((row) => bt.map((col) => row.reduce((sum, value, i) => sum + value * col[i], 0)));
}

export function matScale(matrix, scalar) {
  assertMatrix(matrix, "matrix");
  assertFiniteNumber(scalar, "scalar");
  return matrix.map((row) => row.map((value) => value * scalar));
}

export function matVecMul(matrix, vector) {
  assertMatrix(matrix, "matrix");
  assertVector(vector, "vector");
  if (matrix[0].length !== vector.length) throw new Error("matrix and vector dimensions are not compatible");
  return matrix.map((row) => row.reduce((sum, value, index) => sum + value * vector[index], 0));
}

export function vecAdd(a, b) {
  assertSameVectorLength(a, b);
  return a.map((value, index) => value + b[index]);
}

export function vecSub(a, b) {
  assertSameVectorLength(a, b);
  return a.map((value, index) => value - b[index]);
}

export function vecScale(vector, scalar) {
  assertVector(vector, "vector");
  assertFiniteNumber(scalar, "scalar");
  return vector.map((value) => value * scalar);
}

export function matTrace(matrix) {
  assertMatrix(matrix, "matrix");
  if (matrix.length !== matrix[0].length) throw new Error("matrix must be square");
  return matrix.reduce((sum, row, index) => sum + row[index], 0);
}

export function matInv(matrix) {
  assertMatrix(matrix, "matrix");
  const n = matrix.length;
  if (n !== matrix[0].length) throw new Error("matrix must be square");
  const augmented = matrix.map((row, r) => [...row, ...eye(n)[r]]);

  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(augmented[row][col]) > Math.abs(augmented[pivot][col])) pivot = row;
    }
    if (Math.abs(augmented[pivot][col]) < 1e-12) throw new Error("matrix is singular");
    [augmented[col], augmented[pivot]] = [augmented[pivot], augmented[col]];
    const pivotValue = augmented[col][col];
    augmented[col] = augmented[col].map((value) => value / pivotValue);
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = augmented[row][col];
      augmented[row] = augmented[row].map((value, i) => value - factor * augmented[col][i]);
    }
  }

  return augmented.map((row) => row.slice(n));
}

export function clamp(value, min, max) {
  assertFiniteNumber(value, "value");
  return Math.min(max, Math.max(min, value));
}

export function percentile(values, p) {
  if (!Array.isArray(values) || values.length === 0) throw new Error("values must be a non-empty array");
  assertFiniteNumber(p, "p");
  const sorted = [...values].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(index);
  const hi = Math.ceil(index);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (index - lo);
}

function assertSameShape(a, b) {
  assertMatrix(a, "a");
  assertMatrix(b, "b");
  if (a.length !== b.length || a[0].length !== b[0].length) throw new Error("matrices must have the same shape");
}

function assertSameVectorLength(a, b) {
  assertVector(a, "a");
  assertVector(b, "b");
  if (a.length !== b.length) throw new Error("vectors must have the same length");
}
