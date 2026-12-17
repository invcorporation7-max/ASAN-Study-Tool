import { astToString, evalAst, hasVar, N, simplify } from './ast';
import type { AstNode, CalculusSubStep } from './types';

export interface CalculusStepResult {
  result: AstNode | null;
  subSteps: CalculusSubStep[];
}

export function diffWithSteps(ast: AstNode, v: string): { result: AstNode; subSteps: CalculusSubStep[] } {
  const subSteps: CalculusSubStep[] = [];
  const go = (node: AstNode): AstNode => {
    if (!hasVar(node, v)) {
      return N.num(0);
    }
    if (node.type === 'sym' && node.name === v) {
      return N.num(1);
    }
    if (node.type === 'neg') {
      const inner = go(node.a);
      const res = simplify(N.neg(inner));
      subSteps.push({
        rule: 'Negation Linearity',
        expression: `d/d${v}[−(${astToString(node.a)})] = ${astToString(res)}`,
        explanation: 'Factor out −1 before differentiating.',
      });
      return res;
    }
    if (node.type === 'bin') {
      if (node.op === '+' || node.op === '-') {
        const dl = go(node.l);
        const dr = go(node.r);
        const res = simplify(N.bin(node.op, dl, dr));
        subSteps.push({
          rule: node.op === '+' ? 'Sum Rule' : 'Difference Rule',
          expression: `d/d${v}[${astToString(node)}] = ${astToString(res)}`,
          explanation: `Differentiate term by term across '${node.op}'.`,
        });
        return res;
      }
      if (node.op === '*') {
        if (!hasVar(node.l, v)) {
          const dr = go(node.r);
          const res = simplify(N.bin('*', node.l, dr));
          subSteps.push({
            rule: 'Constant Multiple Rule',
            expression: `d/d${v}[${astToString(node.l)}·${astToString(node.r)}] = ${astToString(res)}`,
            explanation: `Keep constant factor ${astToString(node.l)} outside derivative.`,
          });
          return res;
        }
        if (!hasVar(node.r, v)) {
          const dl = go(node.l);
          const res = simplify(N.bin('*', node.r, dl));
          subSteps.push({
            rule: 'Constant Multiple Rule',
            expression: `d/d${v}[${astToString(node)}] = ${astToString(res)}`,
            explanation: `Keep constant factor ${astToString(node.r)} outside derivative.`,
          });
          return res;
        }
        const dl = go(node.l);
        const dr = go(node.r);
        const res = simplify(N.bin('+', N.bin('*', dl, node.r), N.bin('*', node.l, dr)));
        subSteps.push({
          rule: 'Product Rule',
          expression: `u'·w + u·w' = ${astToString(res)}`,
          explanation: `Applied product rule to (${astToString(node.l)})·(${astToString(node.r)}).`,
        });
        return res;
      }
      if (node.op === '/') {
        if (!hasVar(node.r, v)) {
          const dl = go(node.l);
          const res = simplify(N.bin('/', dl, node.r));
          subSteps.push({
            rule: 'Constant Divisor Rule',
            expression: `d/d${v}[(${astToString(node.l)})/${astToString(node.r)}] = ${astToString(res)}`,
            explanation: `Divide derivative of numerator by constant ${astToString(node.r)}.`,
          });
          return res;
        }
        const dl = go(node.l);
        const dr = go(node.r);
        const res = simplify(
          N.bin('/', N.bin('-', N.bin('*', dl, node.r), N.bin('*', node.l, dr)), N.bin('^', node.r, N.num(2)))
        );
        subSteps.push({
          rule: 'Quotient Rule',
          expression: `(u'w − uw')/w² = ${astToString(res)}`,
          explanation: `Applied quotient rule to (${astToString(node.l)}) / (${astToString(node.r)}).`,
        });
        return res;
      }
      if (node.op === '^') {
        if (!hasVar(node.r, v)) {
          const du = go(node.l);
          const nm1 = simplify(N.bin('-', node.r, N.num(1)));
          const res = simplify(N.bin('*', N.bin('*', node.r, N.bin('^', node.l, nm1)), du));
          subSteps.push({
            rule: 'Power & Chain Rule',
            expression: `d/d${v}[${astToString(node)}] = ${astToString(res)}`,
            explanation: 'Multiply by exponent and reduce exponent by 1, multiplied by inner derivative.',
          });
          return res;
        }
        if (!hasVar(node.l, v)) {
          const du = go(node.r);
          const res = simplify(N.bin('*', N.bin('*', node, N.fn('ln', node.l)), du));
          subSteps.push({
            rule: 'Exponential Base Rule',
            expression: `d/d${v}[a^u] = a^u · ln(a) · u' = ${astToString(res)}`,
            explanation: 'Differentiated exponential function with constant base.',
          });
          return res;
        }
      }
    }
    if (node.type === 'fn') {
      const u = node.arg;
      const du = go(u);
      let outer: AstNode = N.num(0);
      switch (node.name) {
        case 'sin': outer = N.fn('cos', u); break;
        case 'cos': outer = N.neg(N.fn('sin', u)); break;
        case 'tan': outer = N.bin('/', N.num(1), N.bin('^', N.fn('cos', u), N.num(2))); break;
        case 'exp': outer = N.fn('exp', u); break;
        case 'ln':
        case 'log': outer = N.bin('/', N.num(1), u); break;
        case 'sqrt': outer = N.bin('/', N.num(1), N.bin('*', N.num(2), N.fn('sqrt', u))); break;
        case 'asin': outer = N.bin('/', N.num(1), N.fn('sqrt', N.bin('-', N.num(1), N.bin('^', u, N.num(2))))); break;
        case 'acos': outer = N.neg(N.bin('/', N.num(1), N.fn('sqrt', N.bin('-', N.num(1), N.bin('^', u, N.num(2)))))); break;
        case 'atan': outer = N.bin('/', N.num(1), N.bin('+', N.num(1), N.bin('^', u, N.num(2)))); break;
        case 'sinh': outer = N.fn('cosh', u); break;
        case 'cosh': outer = N.fn('sinh', u); break;
        default: outer = N.num(0);
      }
      const res = simplify(N.bin('*', outer, du));
      subSteps.push({
        rule: `Chain Rule (${node.name})`,
        expression: `d/d${v}[${astToString(node)}] = ${astToString(res)}`,
        explanation: `Applied derivative of ${node.name}(u) multiplied by u'.`,
      });
      return res;
    }
    return N.num(0);
  };

  const result = simplify(go(ast));
  return { result, subSteps };
}

export function diff(ast: AstNode, v: string): AstNode {
  return diffWithSteps(ast, v).result;
}

function distribute(ast: AstNode, v: string): AstNode {
  if (ast.type === 'bin' && ast.op === '*') {
    if (ast.r.type === 'bin' && (ast.r.op === '+' || ast.r.op === '-')) {
      return simplify(
        N.bin(ast.r.op, distribute(N.bin('*', ast.l, ast.r.l), v), distribute(N.bin('*', ast.l, ast.r.r), v))
      );
    }
    if (ast.l.type === 'bin' && (ast.l.op === '+' || ast.l.op === '-')) {
      return simplify(
        N.bin(ast.l.op, distribute(N.bin('*', ast.l.l, ast.r), v), distribute(N.bin('*', ast.l.r, ast.r), v))
      );
    }
  }
  return ast;
}

export function integrateWithSteps(ast: AstNode, v: string): CalculusStepResult {
  const subSteps: CalculusSubStep[] = [];
  const go = (rawNode: AstNode): AstNode | null => {
    const node = distribute(simplify(rawNode), v);
    if (!hasVar(node, v)) {
      const res = simplify(N.bin('*', node, N.sym(v)));
      subSteps.push({
        rule: 'Constant Integration Rule',
        expression: `∫ ${astToString(node)} d${v} = ${astToString(res)}`,
        explanation: `Integrate constant with respect to ${v}.`,
      });
      return res;
    }
    if (node.type === 'sym' && node.name === v) {
      const res = simplify(N.bin('*', N.num(0.5), N.bin('^', N.sym(v), N.num(2))));
      subSteps.push({
        rule: 'Identity Power Rule',
        expression: `∫ ${v} d${v} = 0.5*${v}^2`,
        explanation: 'Power rule with n = 1.',
      });
      return res;
    }
    if (node.type === 'neg') {
      const inner = go(node.a);
      if (!inner) return null;
      return simplify(N.neg(inner));
    }
    if (node.type === 'bin') {
      if (node.op === '+' || node.op === '-') {
        const il = go(node.l);
        const ir = go(node.r);
        if (!il || !ir) return null;
        return simplify(N.bin(node.op, il, ir));
      }
      if (node.op === '*') {
        if (!hasVar(node.l, v)) {
          const ir = go(node.r);
          return ir ? simplify(N.bin('*', node.l, ir)) : null;
        }
        if (!hasVar(node.r, v)) {
          const il = go(node.l);
          return il ? simplify(N.bin('*', node.r, il)) : null;
        }
      }
      if (node.op === '/' && !hasVar(node.r, v)) {
        const il = go(node.l);
        return il ? simplify(N.bin('/', il, node.r)) : null;
      }
      if (node.op === '/' && !hasVar(node.l, v)) {
        if (node.r.type === 'sym' && node.r.name === v) {
          const res = simplify(N.bin('*', node.l, N.fn('ln', N.fn('abs', N.sym(v)))));
          subSteps.push({
            rule: 'Logarithmic Integral',
            expression: `∫ (${astToString(node.l)})/${v} d${v} = ${astToString(res)}`,
            explanation: 'Antiderivative of c/v is c·ln|v|.',
          });
          return res;
        }
      }
      if (node.op === '^' && !hasVar(node.r, v)) {
        const nVal = node.r.type === 'num' ? node.r.val : evalAst(node.r, {});
        if (node.l.type === 'sym' && node.l.name === v && Number.isFinite(nVal)) {
          if (Math.abs(nVal + 1) < 1e-9) {
            const res = N.fn('ln', N.fn('abs', N.sym(v)));
            subSteps.push({ rule: 'Logarithmic Integral', expression: `∫ ${v}^(-1) d${v} = ln|${v}|`, explanation: 'Special n = -1 case.' });
            return res;
          }
          const np1 = simplify(N.bin('+', node.r, N.num(1)));
          const res = simplify(N.bin('/', N.bin('^', N.sym(v), np1), np1));
          subSteps.push({
            rule: 'Power Rule',
            expression: `∫ ${v}^${astToString(node.r)} d${v} = ${astToString(res)}`,
            explanation: 'Increment exponent by 1 and divide by new exponent.',
          });
          return res;
        }
        const du = diff(node.l, v);
        if (!hasVar(du, v) && !(du.type === 'num' && du.val === 0)) {
          if (Number.isFinite(nVal) && Math.abs(nVal + 1) < 1e-9) {
            const res = simplify(N.bin('/', N.fn('ln', N.fn('abs', node.l)), du));
            subSteps.push({ rule: 'Linear u-Substitution', expression: `∫ u^(-1) dx = ln|u|/(du/dx)`, explanation: `u = ${astToString(node.l)}` });
            return res;
          }
          const np1 = simplify(N.bin('+', node.r, N.num(1)));
          const res = simplify(N.bin('/', N.bin('^', node.l, np1), N.bin('*', np1, du)));
          subSteps.push({ rule: 'Linear u-Substitution', expression: `∫ (${astToString(node.l)})^n d${v} = ${astToString(res)}`, explanation: `Substituted linear u = ${astToString(node.l)}.` });
          return res;
        }
      }
    }
    if (node.type === 'fn') {
      const k = diff(node.arg, v);
      if (!hasVar(k, v) && !(k.type === 'num' && k.val === 0)) {
        let baseAnti: AstNode | null = null;
        if (node.name === 'sin') baseAnti = N.neg(N.fn('cos', node.arg));
        else if (node.name === 'cos') baseAnti = N.fn('sin', node.arg);
        else if (node.name === 'exp') baseAnti = N.fn('exp', node.arg);
        if (baseAnti) {
          const res = simplify(N.bin('/', baseAnti, k));
          subSteps.push({
            rule: `Function Antiderivative (${node.name})`,
            expression: `∫ ${astToString(node)} d${v} = ${astToString(res)}`,
            explanation: `Divided by constant inner derivative du/d${v} = ${astToString(k)}.`,
          });
          return res;
        }
      }
    }
    return null;
  };

  const result = go(ast);
  return { result: result ? simplify(result) : null, subSteps };
}

export function integrate(ast: AstNode, v: string): AstNode | null {
  return integrateWithSteps(ast, v).result;
}

export function isolateWithSteps(lhs: AstNode, rhs: AstNode, target: string): CalculusStepResult {
  const subSteps: CalculusSubStep[] = [];
  let L = simplify(lhs);
  let R = simplify(rhs);

  const lHas = hasVar(L, target);
  const rHas = hasVar(R, target);
  if (lHas && rHas) return { result: null, subSteps };
  if (!lHas && !rHas) return { result: null, subSteps };
  if (!lHas && rHas) {
    [L, R] = [R, L];
    subSteps.push({
      rule: 'Symmetric Swap',
      expression: `${astToString(L)} = ${astToString(R)}`,
      explanation: `Move target ${target} onto the left-hand side.`,
    });
  }

  for (let guard = 0; guard < 24; guard++) {
    if (L.type === 'sym' && L.name === target) {
      return { result: simplify(R), subSteps };
    }
    if (L.type === 'neg') {
      L = L.a;
      R = simplify(N.neg(R));
      subSteps.push({ rule: 'Negate Both Sides', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Cleared leading minus sign.' });
      continue;
    }
    if (L.type === 'fn') {
      let inv: AstNode | null = null;
      if (L.name === 'sqrt') inv = N.bin('^', R, N.num(2));
      else if (L.name === 'ln' || L.name === 'log') inv = N.fn('exp', R);
      else if (L.name === 'log10') inv = N.bin('^', N.num(10), R);
      else if (L.name === 'exp') inv = N.fn('ln', R);
      else if (L.name === 'sin') inv = N.fn('asin', R);
      else if (L.name === 'cos') inv = N.fn('acos', R);
      else if (L.name === 'tan') inv = N.fn('atan', R);
      if (!inv) return { result: null, subSteps };
      L = L.arg;
      R = simplify(inv);
      subSteps.push({ rule: 'Inverse Function', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Applied inverse operation.' });
      continue;
    }
    if (L.type === 'bin') {
      const inLeft = hasVar(L.l, target);
      const inRight = hasVar(L.r, target);
      if (inLeft && inRight) return { result: null, subSteps };
      if (L.op === '+') {
        if (inLeft) {
          R = simplify(N.bin('-', R, L.r));
          L = L.l;
        } else {
          R = simplify(N.bin('-', R, L.l));
          L = L.r;
        }
        subSteps.push({ rule: 'Subtract Term', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Moved additive term to RHS.' });
        continue;
      }
      if (L.op === '-') {
        if (inLeft) {
          R = simplify(N.bin('+', R, L.r));
          L = L.l;
        } else {
          R = simplify(N.bin('-', L.l, R));
          L = L.r;
        }
        subSteps.push({ rule: 'Isolate Subtraction', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Balanced subtraction term.' });
        continue;
      }
      if (L.op === '*') {
        if (inLeft) {
          R = simplify(N.bin('/', R, L.r));
          L = L.l;
        } else {
          R = simplify(N.bin('/', R, L.l));
          L = L.r;
        }
        subSteps.push({ rule: 'Divide Factor', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Divided both sides by multiplicative factor.' });
        continue;
      }
      if (L.op === '/') {
        if (inLeft) {
          R = simplify(N.bin('*', R, L.r));
          L = L.l;
        } else {
          R = simplify(N.bin('/', L.l, R));
          L = L.r;
        }
        subSteps.push({ rule: 'Cross-Multiply', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Eliminated denominator.' });
        continue;
      }
      if (L.op === '^' && inLeft) {
        if (L.r.type === 'num' && L.r.val === 2) {
          R = simplify(N.fn('sqrt', R));
        } else {
          R = simplify(N.bin('^', R, N.bin('/', N.num(1), L.r)));
        }
        L = L.l;
        subSteps.push({ rule: 'Inverse Power', expression: `${astToString(L)} = ${astToString(R)}`, explanation: 'Extracted root/fractional power.' });
        continue;
      }
      return { result: null, subSteps };
    }
    return { result: null, subSteps };
  }
  return { result: null, subSteps };
}

export function isolate(lhs: AstNode, rhs: AstNode, target: string): AstNode | null {
  return isolateWithSteps(lhs, rhs, target).result;
}

export function simpsonIntegral(ast: AstNode, indep: string, a: number, b: number, n = 120): number {
  const evenN = Math.max(4, n % 2 === 0 ? n : n + 1);
  const h = (b - a) / evenN;
  let sum = evalAst(ast, { [indep]: a }) + evalAst(ast, { [indep]: b });
  for (let i = 1; i < evenN; i++) {
    const x = a + i * h;
    const fx = evalAst(ast, { [indep]: x });
    sum += (i % 2 === 0 ? 2 : 4) * (Number.isFinite(fx) ? fx : 0);
  }
  return (h / 3) * sum;
}
