/**
 * Parses the infix expressions that HeuristicLib returns for a symbolic regression model, so they
 * can be typeset as maths instead of shown as a raw string.
 *
 * The grammar covers what the formatter emits: numbers (including exponent notation), quoted or
 * bare variable names, the operators `+ - * / ^`, and function calls. An unknown function name is
 * kept as a generic call rather than failing, so a formula always renders.
 */

export type BinaryOperator = "+" | "-" | "*" | "/" | "^";

export type ExpressionNode =
    | { kind: "number"; value: number; raw: string }
    | { kind: "variable"; name: string }
    | { kind: "negate"; operand: ExpressionNode }
    | { kind: "binary"; operator: BinaryOperator; left: ExpressionNode; right: ExpressionNode }
    | { kind: "call"; name: string; args: ExpressionNode[] };

export type ParseResult = { ok: true; node: ExpressionNode } | { ok: false; error: string };

type Token =
    | { kind: "number"; value: number; raw: string }
    | { kind: "variable"; name: string }
    | { kind: "identifier"; name: string }
    | { kind: "operator"; value: BinaryOperator }
    | { kind: "punctuation"; value: "(" | ")" | "," };

const OPERATORS = new Set(["+", "-", "*", "/", "^"]);

function tokenize(input: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;

    while (index < input.length) {
        const char = input[index];

        if (/\s/.test(char)) {
            index++;
            continue;
        }

        // A quoted variable name, which is how HeuristicLib writes every variable.
        if (char === "'" || char === '"') {
            const end = input.indexOf(char, index + 1);
            if (end === -1) {
                throw new Error("An unterminated variable name.");
            }
            tokens.push({ kind: "variable", name: input.slice(index + 1, end) });
            index = end + 1;
            continue;
        }

        if (/[0-9]/.test(char) || (char === "." && /[0-9]/.test(input[index + 1] ?? ""))) {
            const match = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(input.slice(index));
            if (!match) {
                throw new Error(`A malformed number at position ${index}.`);
            }
            tokens.push({ kind: "number", value: Number(match[0]), raw: match[0] });
            index += match[0].length;
            continue;
        }

        if (/[A-Za-z_]/.test(char)) {
            const match = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(input.slice(index));
            if (!match) {
                throw new Error(`A malformed name at position ${index}.`);
            }
            tokens.push({ kind: "identifier", name: match[0] });
            index += match[0].length;
            continue;
        }

        if (OPERATORS.has(char)) {
            tokens.push({ kind: "operator", value: char as BinaryOperator });
            index++;
            continue;
        }

        if (char === "(" || char === ")" || char === ",") {
            tokens.push({ kind: "punctuation", value: char });
            index++;
            continue;
        }

        throw new Error(`An unexpected character ${char} at position ${index}.`);
    }

    return tokens;
}

class Parser {
    private _position = 0;

    constructor(private readonly _tokens: Token[]) {}

    parse(): ExpressionNode {
        const node = this.parseAdditive();
        if (this._position < this._tokens.length) {
            throw new Error("Trailing input after the expression.");
        }
        return node;
    }

    private peek(): Token | undefined {
        return this._tokens[this._position];
    }

    private takeOperator(...operators: BinaryOperator[]): BinaryOperator | null {
        const token = this.peek();
        if (token?.kind === "operator" && operators.includes(token.value)) {
            this._position++;
            return token.value;
        }
        return null;
    }

    private takePunctuation(value: "(" | ")" | ","): boolean {
        const token = this.peek();
        if (token?.kind === "punctuation" && token.value === value) {
            this._position++;
            return true;
        }
        return false;
    }

    private expectPunctuation(value: "(" | ")" | ","): void {
        if (!this.takePunctuation(value)) {
            throw new Error(`Expected ${value}.`);
        }
    }

    private parseAdditive(): ExpressionNode {
        let left = this.parseMultiplicative();
        let operator = this.takeOperator("+", "-");

        while (operator) {
            left = { kind: "binary", operator, left, right: this.parseMultiplicative() };
            operator = this.takeOperator("+", "-");
        }

        return left;
    }

    private parseMultiplicative(): ExpressionNode {
        let left = this.parseUnary();
        let operator = this.takeOperator("*", "/");

        while (operator) {
            left = { kind: "binary", operator, left, right: this.parseUnary() };
            operator = this.takeOperator("*", "/");
        }

        return left;
    }

    private parseUnary(): ExpressionNode {
        if (this.takeOperator("+")) {
            return this.parseUnary();
        }

        if (this.takeOperator("-")) {
            const operand = this.parseUnary();
            // A literal keeps its sign, so `-2` stays one number rather than a negation.
            return operand.kind === "number"
                ? { kind: "number", value: -operand.value, raw: `-${operand.raw}` }
                : { kind: "negate", operand };
        }

        return this.parsePower();
    }

    private parsePower(): ExpressionNode {
        const base = this.parsePrimary();

        if (this.takeOperator("^")) {
            // Powers are right-associative, and a signed exponent is allowed.
            return { kind: "binary", operator: "^", left: base, right: this.parseUnary() };
        }

        return base;
    }

    private parsePrimary(): ExpressionNode {
        const token = this.peek();

        if (token === undefined) {
            throw new Error("The expression ends early.");
        }

        if (token.kind === "number") {
            this._position++;
            return { kind: "number", value: token.value, raw: token.raw };
        }

        if (token.kind === "variable") {
            this._position++;
            return { kind: "variable", name: token.name };
        }

        if (token.kind === "identifier") {
            this._position++;

            // A name followed by "(" is a function call, any other name is a bare variable.
            if (!this.takePunctuation("(")) {
                return { kind: "variable", name: token.name };
            }

            const args: ExpressionNode[] = [];
            if (!this.takePunctuation(")")) {
                args.push(this.parseAdditive());
                while (this.takePunctuation(",")) {
                    args.push(this.parseAdditive());
                }
                this.expectPunctuation(")");
            }

            return { kind: "call", name: token.name.toUpperCase(), args };
        }

        if (token.kind === "punctuation" && token.value === "(") {
            this._position++;
            const node = this.parseAdditive();
            this.expectPunctuation(")");
            return node;
        }

        throw new Error("An unexpected token in the expression.");
    }
}

function isZero(node: ExpressionNode): boolean {
    return node.kind === "number" && node.value === 0;
}

function isOne(node: ExpressionNode): boolean {
    return node.kind === "number" && node.value === 1;
}

/**
 * Drops the trivial tails the formatter leaves behind, such as `* 1` and `+ 0`, so the typeset
 * formula is no longer than it needs to be.
 */
export function simplify(node: ExpressionNode): ExpressionNode {
    switch (node.kind) {
        case "number":
        case "variable":
            return node;

        case "negate": {
            const operand = simplify(node.operand);
            if (operand.kind === "number") {
                return { kind: "number", value: -operand.value, raw: `-${operand.raw}` };
            }
            if (operand.kind === "negate") {
                return operand.operand;
            }
            return { kind: "negate", operand };
        }

        case "call":
            return { kind: "call", name: node.name, args: node.args.map(simplify) };

        case "binary": {
            const left = simplify(node.left);
            const right = simplify(node.right);

            switch (node.operator) {
                case "+":
                    if (isZero(left)) {
                        return right;
                    }
                    if (isZero(right)) {
                        return left;
                    }
                    break;
                case "-":
                    if (isZero(right)) {
                        return left;
                    }
                    if (isZero(left)) {
                        return simplify({ kind: "negate", operand: right });
                    }
                    break;
                case "*":
                    if (isZero(left) || isZero(right)) {
                        return { kind: "number", value: 0, raw: "0" };
                    }
                    if (isOne(left)) {
                        return right;
                    }
                    if (isOne(right)) {
                        return left;
                    }
                    break;
                case "/":
                    if (isOne(right)) {
                        return left;
                    }
                    break;
                case "^":
                    if (isOne(right)) {
                        return left;
                    }
                    if (isZero(right)) {
                        return { kind: "number", value: 1, raw: "1" };
                    }
                    break;
            }

            return { kind: "binary", operator: node.operator, left, right };
        }
    }
}

/** Parses and simplifies an expression. Returns the failure reason instead of throwing. */
export function parseExpression(expression: string): ParseResult {
    try {
        const node = new Parser(tokenize(expression)).parse();
        return { ok: true, node: simplify(node) };
    } catch (error) {
        return { ok: false, error: (error as Error).message };
    }
}

const SIGNIFICANT_DIGITS = 3;

/**
 * Formats a constant for display: three significant digits by default, or the value as the backend
 * wrote it when full precision is asked for. The sign is left to the renderer.
 */
export function formatConstant(
    value: number,
    raw: string,
    precision: "rounded" | "full" = "rounded",
): string {
    if (precision === "full") {
        return raw.replace(/^-/, "");
    }

    const magnitude = Math.abs(value);

    if (magnitude === 0) {
        return "0";
    }

    if (magnitude < 1e-4 || magnitude >= 1e6) {
        // Trailing zeros in the mantissa only add noise, as they do at three digits below.
        return magnitude
            .toExponential(SIGNIFICANT_DIGITS - 1)
            .replace(/^([0-9]+)\.?0*e/, "$1e")
            .replace(/^([0-9]+\.[0-9]*[1-9])0+e/, "$1e");
    }

    // `toPrecision` keeps trailing zeros, which only add noise at three digits.
    return Number(magnitude.toPrecision(SIGNIFICANT_DIGITS)).toString();
}

/**
 * Splits a variable name into the part that is set in italics and its subscript, so `x1` is typeset
 * as *x*₁.
 */
export function splitVariableName(name: string): { base: string; subscript: string } {
    const match = /^(.*?)(\d+)$/.exec(name);
    return match ? { base: match[1], subscript: match[2] } : { base: name, subscript: "" };
}

/** Collects the variable names in an expression, in the order they first appear. */
export function collectVariables(node: ExpressionNode): string[] {
    const names: string[] = [];

    const walk = (current: ExpressionNode): void => {
        switch (current.kind) {
            case "variable":
                if (!names.includes(current.name)) {
                    names.push(current.name);
                }
                break;
            case "negate":
                walk(current.operand);
                break;
            case "binary":
                walk(current.left);
                walk(current.right);
                break;
            case "call":
                current.args.forEach(walk);
                break;
            case "number":
                break;
        }
    };

    walk(node);
    return names;
}
