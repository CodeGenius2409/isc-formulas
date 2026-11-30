// Plain text from the small part of LaTeX the tools write, for "Copy working": something a student
// can paste into notes, such as "x = 5/2" or "[2 1; 0 3]", rather than LaTeX source.

const SYMBOLS: Record<string, string> = {
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', neq: '≠', ne: '≠', le: '≤', leq: '≤', ge: '≥', geq: '≥',
  Rightarrow: '⇒', Leftrightarrow: '⇔', implies: '⇒', iff: '⇔', therefore: '∴', because: '∵', to: '→', rightarrow: '→', leftarrow: '←',
  approx: '≈', sim: '~', infty: '∞', circ: '°', degree: '°', oplus: '⊕', odot: '⊙', sum: 'Σ', Sigma: 'Σ', prod: 'Π', Pi: 'Π',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', theta: 'θ', lambda: 'λ', mu: 'μ', pi: 'π', sigma: 'σ', phi: 'φ', omega: 'ω',
  perp: '⊥', parallel: '∥', in: '∈', cdots: '⋯', ldots: '…', dots: '…', lvert: '|', rvert: '|', vert: '|', lVert: '‖', rVert: '‖', mid: '|',
  quad: '  ', qquad: '    ', ',': ' ', ';': ' ', ':': ' ', '!': '', ' ': ' ', '{': '{', '}': '}', '%': '%', '&': '&', '#': '#', '_': '_',
  langle: '⟨', rangle: '⟩', land: '∧', lor: '∨', neg: '~', lnot: '~', wedge: '∧', vee: '∨', equiv: '≡', checkmark: '✓', ast: '*',
  hat: '', vec: '', mathbf: '', boldsymbol: '', mathrm: '', textbf: '', displaystyle: '', textstyle: '', left: '', right: '', bigl: '', bigr: '', Bigl: '', Bigr: '',
};

const SUPER: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻', '+': '⁺', n: 'ⁿ', T: 'ᵀ', '−': '⁻' };
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', x: 'ₓ', '+': '₊', '-': '₋', '−': '₋' };

const HATS: Record<string, string> = { i: 'î', j: 'ĵ', k: 'k̂', n: 'n̂' };

class Reader {
  i = 0;
  constructor(readonly s: string) {}
  done(): boolean {
    return this.i >= this.s.length;
  }
  peek(): string {
    return this.s[this.i] ?? '';
  }
  /** One argument: a braced group, a command, or a single character. */
  arg(): string {
    while (this.peek() === ' ') this.i++;
    if (this.peek() === '{') {
      const start = ++this.i;
      let depth = 1;
      while (!this.done() && depth) {
        const c = this.s[this.i++];
        if (c === '\\') this.i++;
        else if (c === '{') depth++;
        else if (c === '}') depth--;
      }
      return this.s.slice(start, this.i - 1);
    }
    if (this.peek() === '\\') {
      const start = this.i++;
      while (/[A-Za-z]/.test(this.peek())) this.i++;
      if (this.i === start + 1) this.i++;
      return this.s.slice(start, this.i);
    }
    return this.s[this.i++] ?? '';
  }
}

/** Brackets a fraction's part when it has more than one term, as one writes "(x + 1)/2". */
const wrap = (t: string) => (/^[\w.′'⁻¹²³√αβγθλμπ]+$|^\(.*\)$|^\|[^|]*\|$|^-?\d+$/u.test(t.trim()) ? t.trim() : `(${t.trim()})`);

function script(text: string, map: Record<string, string>, mark: string): string {
  const t = text.trim();
  if (t && [...t].every((c) => map[c])) return [...t].map((c) => map[c]).join('');
  return `${mark}(${t})`;
}

function matrix(body: string, open: string, close: string): string {
  const rows = body
    .split(/\\\\/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) =>
      r
        .split('&')
        .map((c) => convert(c).trim())
        .join('  '),
    );
  return `${open}${rows.join('; ')}${close}`;
}

function convert(tex: string): string {
  const r = new Reader(tex);
  let out = '';
  while (!r.done()) {
    const c = r.peek();
    if (c === '\\') {
      const name = r.arg().slice(1);
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const a = convert(r.arg());
        const b = convert(r.arg());
        out += `${wrap(a)}/${wrap(b)}`;
      } else if (name === 'sqrt') {
        const inner = convert(r.arg());
        out += `√${wrap(inner)}`;
      } else if (name === 'overline' || name === 'bar') {
        const inner = convert(r.arg()).trim();
        out += /^[A-Za-z]$/.test(inner) ? `${inner}′` : `(${inner})′`;
      } else if (name === 'hat') {
        const inner = convert(r.arg()).trim();
        out += HATS[inner] ?? `${inner}̂`;
      } else if (name === 'vec' || name === 'overrightarrow') {
        out += `${convert(r.arg()).trim()}⃗`;
      } else if (name === 'operatorname') {
        out += ` ${convert(r.arg())} `;
      } else if (name === 'text' || name === 'textrm' || name === 'textit' || name === 'mathrm' || name === 'mathbf' || name === 'boldsymbol' || name === 'mathit') {
        out += convert(r.arg());
      } else if (name === 'begin') {
        const env = r.arg();
        const end = tex.indexOf(`\\end{${env}}`, r.i);
        const body = end < 0 ? tex.slice(r.i) : tex.slice(r.i, end);
        r.i = end < 0 ? tex.length : end + `\\end{${env}}`.length;
        if (env === 'vmatrix') out += matrix(body, '|', '|');
        else if (env === 'pmatrix') out += matrix(body, '(', ')');
        else if (env === 'bmatrix' || env === 'matrix' || env === 'array') out += matrix(body.replace(/^\{[^}]*\}/, ''), '[', ']');
        else out += body
          .split(/\\\\/)
          .map((l) => convert(l.replace(/&/g, '')))
          .join('\n');
      } else if (name === 'color' || name === 'textcolor') {
        r.arg();
      } else if (name in SYMBOLS) {
        out += SYMBOLS[name];
      } else {
        out += name;
      }
    } else if (c === '^') {
      r.i++;
      out += script(convert(r.arg()), SUPER, '^');
    } else if (c === '_') {
      r.i++;
      out += script(convert(r.arg()), SUB, '_');
    } else if (c === '{' || c === '}') {
      r.i++;
    } else if (c === '~') {
      r.i++;
      out += ' ';
    } else if (c === '&') {
      r.i++;
    } else {
      r.i++;
      out += c;
    }
  }
  return out;
}

export function texToText(tex: string): string {
  return convert(tex)
    .replace(/\s*([=×÷±≠≤≥⇒⇔→≈])\s*/g, ' $1 ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?([,;]) ?/g, '$1 ')
    .replace(/\( /g, '(')
    .replace(/ \)/g, ')')
    .trim();
}
