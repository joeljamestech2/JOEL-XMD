function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        num += expr[i++];
      }
      if (!/^\d*\.?\d+$/.test(num)) throw new Error('Invalid number');
      tokens.push({ type: 'num', value: Number(num) });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < expr.length && /[a-zA-Z]/.test(expr[i])) {
        id += expr[i++];
      }
      tokens.push({ type: 'id', value: id.toLowerCase() });
      continue;
    }
    if ('+-*/%^(),'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }
    throw new Error(`Unexpected character "${ch}"`);
  }
  return tokens;
}

function evaluateExpression(expr) {
  const tokens = tokenize(expr);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parsePrimary() {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const val = parseAddSub();
      if (peek()?.value !== ')') throw new Error('Missing closing parenthesis');
      consume();
      return val;
    }

    if (tok.type === 'id') {
      consume();
      if (tok.value === 'pi') return Math.PI;
      if (tok.value === 'e') return Math.E;

      if (peek()?.value === '(') {
        consume();
        const arg = parseAddSub();
        if (peek()?.value !== ')') throw new Error('Missing closing parenthesis');
        consume();
        const fns = {
          sqrt: Math.sqrt,
          abs: Math.abs,
          round: Math.round,
          floor: Math.floor,
          ceil: Math.ceil,
          sin: Math.sin,
          cos: Math.cos,
          tan: Math.tan,
          log: Math.log10,
          ln: Math.log
        };
        if (!fns[tok.value]) throw new Error(`Unknown function "${tok.value}"`);
        return fns[tok.value](arg);
      }
      throw new Error(`Unknown identifier "${tok.value}"`);
    }

    throw new Error('Invalid syntax');
  }

  function parseUnary() {
    if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const val = parseUnary();
      return op === '-' ? -val : val;
    }
    return parsePrimary();
  }

  function parsePower() {
    let left = parseUnary();
    if (peek()?.type === 'op' && peek().value === '^') {
      consume();
      const right = parsePower();
      left = Math.pow(left, right);
    }
    return left;
  }

  function parseMulDiv() {
    let left = parsePower();
    while (peek()?.type === 'op' && ['*', '/', '%'].includes(peek().value)) {
      const op = consume().value;
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else left %= right;
    }
    return left;
  }

  function parseAddSub() {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && ['+', '-'].includes(peek().value)) {
      const op = consume().value;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  const result = parseAddSub();
  if (pos < tokens.length) throw new Error('Unexpected trailing input');
  if (!Number.isFinite(result)) throw new Error('Result is not finite');
  return result;
}

export default {
  command: 'calculator',
  aliases: ['calc', 'math'],
  category: 'tools',
  description: 'Evaluate mathematical expressions safely.',
  usage: 'calculator <expression>',

  async execute({ sock, m, from, text, prefix }) {
    const expr = text.trim();
    if (!expr) {
      return sock.sendMessage(
        from,
        { text: `Provide a math expression.\nUsage: ${prefix}calculator (25 * 4) + sqrt(144)` },
        { quoted: m, rawFont: true }
      );
    }

    try {
      const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/');
      const result = evaluateExpression(normalized);
      return sock.sendMessage(
        from,
        { text: `${expr} = *${result}*` },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Calculation error: ${err?.message || 'Invalid expression'}` },
        { quoted: m }
      );
    }
  }
};
