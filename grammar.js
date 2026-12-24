/**
 * @file grafana alloy grammer for tree-sitter
 * @author Matt Conway
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Binary precedences follow the Alloy syntax specification; unary binds tighter than `^`.
const PREC = {
  or: 1,
  and: 2,
  comparison: 3,
  add: 4,
  multiply: 5,
  power: 6,
  unary: 7,
  access: 8,
};

module.exports = grammar({
  name: "alloy",

  extras: ($) => [/\s/, $.comment],

  rules: {
    source_file: ($) => repeat(choice($.attribute, $.block)),

    comment: ($) => token(choice(seq("//", /.*/), seq("/*", /([^*]|\*+[^*/])*\*+/, "/"))),

    attribute: ($) => seq(field("name", choice($.identifier, $.string)), "=", field("value", $.expression)),

    block: ($) =>
      seq(
        field("name", $.identifier),
        field("label", optional($.string)),
        "{",
        repeat(choice($.attribute, $.block)),
        "}",
      ),

    expression: ($) =>
      choice(
        $.identifier,
        $.string,
        $.boolean,
        $.number,
        $.null,
        $.array,
        $.object,
        $.function,
        $.unary_expression,
        $.binary_expression,
        $.parenthesized_expression,
        $.subscript_expression,
        $.field_expression,
      ),

    parenthesized_expression: ($) => seq("(", $.expression, ")"),

    unary_expression: ($) => prec(PREC.unary, seq(field("operator", choice("!", "-")), field("operand", $.expression))),

    binary_expression: ($) => {
      const table = [
        [prec.left, PREC.or, "||"],
        [prec.left, PREC.and, "&&"],
        [prec.left, PREC.comparison, choice("==", "!=", "<", "<=", ">", ">=")],
        [prec.left, PREC.add, choice("+", "-")],
        [prec.left, PREC.multiply, choice("*", "/", "%")],
        [prec.right, PREC.power, "^"],
      ];

      return choice(
        ...table.map(([associate, precedence, operator]) =>
          associate(
            precedence,
            seq(field("left", $.expression), field("operator", operator), field("right", $.expression)),
          ),
        ),
      );
    },

    subscript_expression: ($) =>
      prec(PREC.access, seq(field("object", $.expression), "[", field("index", $.expression), "]")),

    // A dotted name is one `identifier`; this is a field of any other expression.
    field_expression: ($) =>
      seq(field("object", alias($._access_object, $.expression)), ".", field("field", $.identifier)),

    _access_object: ($) =>
      choice($.function, $.parenthesized_expression, $.subscript_expression, $.field_expression, $.array, $.object),

    identifier: ($) => prec.right(seq($._identifier, repeat(seq(".", $._identifier)))),

    _identifier: ($) => /[a-zA-Z_][a-zA-Z0-9_]*/,

    // Backtick strings are raw: no escapes, and they may span lines.
    string: ($) =>
      choice(
        seq('"', optional($.string_content), token.immediate('"')),
        seq("`", optional(alias($._raw_string_content, $.string_content)), token.immediate("`")),
      ),

    // The text between the quotes, such as a block label. The precedence keeps
    // `"// x"` from lexing as a comment.
    string_content: (_) => token.immediate(prec(1, /([^"\\]|\\.)+/)),

    _raw_string_content: (_) => token.immediate(prec(1, /[^`]+/)),

    boolean: ($) => choice("true", "false"),

    number: ($) => choice(/\d+/, /\d+\.\d*/),

    null: ($) => "null",

    array: ($) => seq("[", commaSep($.expression), "]"),

    object: ($) => seq("{", commaSep($.attribute), "}"),

    function: ($) => seq(field("name", $.identifier), "(", field("arguments", commaSep($.expression)), ")"),
  },
});

/** A comma-separated list with an optional trailing comma. */
function commaSep(rule) {
  return optional(seq(rule, repeat(seq(",", rule)), optional(",")));
}
