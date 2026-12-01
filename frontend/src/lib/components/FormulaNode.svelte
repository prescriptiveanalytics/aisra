<script lang="ts">
    import Self from "./FormulaNode.svelte";
    import type { FormulaOptions } from "$lib/types/formula";
    import {
        formatConstant,
        splitVariableName,
        type ExpressionNode,
    } from "$lib/utils/parseExpression";

    const {
        node,
        precision = "rounded",
        fractions = "inline",
        penClassOf,
    }: FormulaOptions & { node: ExpressionNode } = $props();

    const options = $derived({ precision, fractions, penClassOf });

    const BINARY_PRECEDENCE: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 4 };

    /**
     * How tightly a rendered node binds, which decides where brackets are needed. A negative
     * literal binds like a leading minus sign rather than like a plain number.
     */
    function precedenceOf(current: ExpressionNode): number {
        switch (current.kind) {
            case "number":
                return current.value < 0 ? 3 : 5;
            case "variable":
                return 5;
            case "negate":
                return 3;
            case "binary":
                return BINARY_PRECEDENCE[current.operator];
            case "call":
                // `exp` and `log` of a simple argument are written without brackets of their own.
                return bareFunctionForm(current) ? 2 : 5;
        }
    }

    /** Whether a node is short enough to sit in a superscript or after a bare function name. */
    function isSimple(current: ExpressionNode): boolean {
        switch (current.kind) {
            case "number":
            case "variable":
                return true;
            case "negate":
                return isSimple(current.operand);
            case "binary":
                return (
                    current.operator === "*" && isSimple(current.left) && isSimple(current.right)
                );
            case "call":
                return false;
        }
    }

    function isRadical(current: ExpressionNode): boolean {
        return current.kind === "call" && (current.name === "SQRT" || current.name === "CBRT");
    }

    /** `exp 2x` and `log 2x` need no brackets; a radical argument brackets itself. */
    function bareFunctionForm(current: ExpressionNode & { kind: "call" }): boolean {
        return (
            (current.name === "EXP" || current.name === "LOG") &&
            current.args.length === 1 &&
            (isSimple(current.args[0]) || isRadical(current.args[0]))
        );
    }

    function needsBrackets(child: ExpressionNode, required: number): boolean {
        return precedenceOf(child) < required;
    }

    /**
     * A product or quotient on the right of a product is bracketed, so that juxtaposed factors
     * such as "-0.249 x1 (0.227 x2)" cannot be misread as one run of numbers and variables.
     */
    function needsFactorBrackets(child: ExpressionNode): boolean {
        return precedenceOf(child) <= 2;
    }

    const variable = $derived(
        node.kind === "variable" ? splitVariableName(node.name) : { base: "", subscript: "" },
    );

    const penClass = $derived(node.kind === "variable" ? penClassOf?.(node.name) : undefined);

    /** A constant, split so that exponent notation can be set as a power of ten. */
    const constant = $derived.by(() => {
        if (node.kind !== "number") {
            return null;
        }
        const text = formatConstant(node.value, node.raw, precision);
        const match = /^([0-9.]+)e([+-])(\d+)$/.exec(text);
        return {
            negative: node.value < 0,
            mantissa: match ? match[1] : text,
            exponent: match ? `${match[2] === "-" ? "−" : ""}${match[3]}` : null,
        };
    });

    /** The multiplication of two constants needs a dot; everything else reads as juxtaposition. */
    const explicitTimes = $derived(
        node.kind === "binary" && node.operator === "*" && node.right.kind === "number",
    );

    /** `e` with a superscript when the exponent is short, upright `exp` when it is not. */
    const superscriptExp = $derived(
        node.kind === "call" &&
            node.name === "EXP" &&
            node.args.length === 1 &&
            isSimple(node.args[0]),
    );
</script>

{#if node.kind === "number" && constant}
    {#if constant.negative}<span>&#x2212;</span>{/if}<span class="num">{constant.mantissa}</span
    >{#if constant.exponent}<span class="num">
            &#xD7;10<sup>{constant.exponent}</sup>
        </span>{/if}
{:else if node.kind === "variable"}
    <span class={penClass}
        ><i>{variable.base}</i>{#if variable.subscript}<sub>{variable.subscript}</sub>{/if}</span
    >
{:else if node.kind === "negate"}
    <span>&#x2212;</span>{#if needsBrackets(node.operand, 2)}<span
            >(<Self node={node.operand} {...options} />)</span
        >{:else}<Self node={node.operand} {...options} />{/if}
{:else if node.kind === "binary" && (node.operator === "+" || node.operator === "-")}
    {#if needsBrackets(node.left, 1)}<span>(<Self node={node.left} {...options} />)</span
        >{:else}<Self node={node.left} {...options} />{/if}
    {node.operator === "+" ? "+" : "−"}
    {#if precedenceOf(node.right) <= 1}<span>(<Self node={node.right} {...options} />)</span
        >{:else}<Self node={node.right} {...options} />{/if}
{:else if node.kind === "binary" && node.operator === "*"}
    {#if needsBrackets(node.left, 2)}<span>(<Self node={node.left} {...options} />)</span
        >{:else}<Self node={node.left} {...options} />{/if}{#if explicitTimes}<span
            class="px-[0.2em]">&#xB7;</span
        >{/if}
    {#if needsFactorBrackets(node.right)}<span>(<Self node={node.right} {...options} />)</span
        >{:else}<Self node={node.right} {...options} />{/if}
{:else if node.kind === "binary" && node.operator === "/"}
    {#if fractions === "stacked"}
        <span class="frac"
            ><span><Self node={node.left} {...options} /></span><span
                ><Self node={node.right} {...options} /></span
            ></span
        >
    {:else}
        {#if needsBrackets(node.left, 2)}<span>(<Self node={node.left} {...options} />)</span
            >{:else}<Self node={node.left} {...options} />{/if}
        /
        {#if precedenceOf(node.right) <= 2}<span>(<Self node={node.right} {...options} />)</span
            >{:else}<Self node={node.right} {...options} />{/if}
    {/if}
{:else if node.kind === "binary" && node.operator === "^"}
    {#if needsBrackets(node.left, 4)}<span>(<Self node={node.left} {...options} />)</span
        >{:else}<Self node={node.left} {...options} />{/if}<sup
        ><Self node={node.right} {...options} /></sup
    >
{:else if node.kind === "call"}
    {@const name = node.name}
    {#if name === "SQRT" && node.args.length === 1}
        <span class="rad"
            ><span class="rad-sign">&#x221A;</span><span class="rad-body"
                ><Self node={node.args[0]} {...options} /></span
            ></span
        >
    {:else if name === "CBRT" && node.args.length === 1}
        <span class="rad"
            ><sup>3</sup><span class="rad-sign">&#x221A;</span><span class="rad-body"
                ><Self node={node.args[0]} {...options} /></span
            ></span
        >
    {:else if name === "ROOT" && node.args.length === 2}
        <span class="rad"
            ><sup><Self node={node.args[1]} {...options} /></sup><span class="rad-sign"
                >&#x221A;</span
            ><span class="rad-body"><Self node={node.args[0]} {...options} /></span></span
        >
    {:else if name === "SQR" && node.args.length === 1}
        {#if needsBrackets(node.args[0], 4)}<span>(<Self node={node.args[0]} {...options} />)</span
            >{:else}<Self node={node.args[0]} {...options} />{/if}<sup>2</sup>
    {:else if name === "CUBE" && node.args.length === 1}
        {#if needsBrackets(node.args[0], 4)}<span>(<Self node={node.args[0]} {...options} />)</span
            >{:else}<Self node={node.args[0]} {...options} />{/if}<sup>3</sup>
    {:else if name === "POW" && node.args.length === 2}
        {#if needsBrackets(node.args[0], 4)}<span>(<Self node={node.args[0]} {...options} />)</span
            >{:else}<Self node={node.args[0]} {...options} />{/if}<sup
            ><Self node={node.args[1]} {...options} /></sup
        >
    {:else if name === "ABS" && node.args.length === 1}
        <span>|<Self node={node.args[0]} {...options} />|</span>
    {:else if superscriptExp}
        <i>e</i><sup><Self node={node.args[0]} {...options} /></sup>
    {:else if bareFunctionForm(node)}
        <span>{name.toLowerCase()}</span>
        <Self node={node.args[0]} {...options} />
    {:else}
        <span>{name.toLowerCase()}</span><span
            >({#each node.args as argument, index (index)}{#if index > 0},
                {/if}<Self node={argument} {...options} />{/each})</span
        >
    {/if}
{/if}
