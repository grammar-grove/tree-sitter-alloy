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
    source_file: ($) => repeat($._statement),

    _statement: ($) => choice($.attribute, $.block),

    comment: ($) => token(choice(seq("//", /.*/), seq("/*", /([^*]|\*+[^*/])*\*+/, "/"))),

    // A statement is named by a single identifier; only an object key may be a string.
    attribute: ($) => seq(field("name", alias($._identifier, $.identifier)), "=", field("value", $.expression)),

    _object_field: ($) =>
      seq(field("name", choice(alias($._identifier, $.identifier), $.string)), "=", field("value", $.expression)),

    block: ($) => seq(field("name", $.identifier), field("label", optional($.string)), "{", repeat($._statement), "}"),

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
      choice(
        $.function,
        $.parenthesized_expression,
        $.subscript_expression,
        $.field_expression,
        $.array,
        $.object,
        $.string,
      ),

    identifier: ($) => prec.right(seq($._identifier, repeat(seq(".", $._identifier)))),

    _identifier: ($) => /[\p{L}_][\p{L}\p{Nd}_]*/,

    // Backtick strings are raw: no escapes, and they may span lines.
    string: ($) =>
      choice(
        seq('"', optional($.string_content), token.immediate('"')),
        seq("`", optional(alias($._raw_string_content, $.string_content)), token.immediate("`")),
      ),

    // The text between the quotes, such as a block label. The precedence keeps
    // `"// x"` from lexing as a comment.
    string_content: ($) =>
      repeat1(choice(token.immediate(prec(1, /[^"\\\n]+/)), $.escape_sequence, token.immediate(/\\./))),

    // The escapes of the Alloy scanner. Any other escaped character is left as plain content.
    escape_sequence: (_) =>
      token.immediate(prec(1, /\\([abfnrtv\\"]|[0-7]{3}|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8})/)),

    _raw_string_content: (_) => token.immediate(prec(1, /[^`]+/)),

    boolean: ($) => choice("true", "false"),

    number: ($) => choice(/\d+([eE][+-]?\d+)?/, /\d+\.\d*([eE][+-]?\d+)?/, /\.\d+([eE][+-]?\d+)?/),

    null: ($) => "null",

    array: ($) => seq("[", commaSep($.expression), "]"),

    object: ($) => seq("{", commaSep(alias($._object_field, $.attribute)), "}"),

    // The callee is usually a name, but any call, access or parenthesized expression can be called.
    function: ($) =>
      prec(
        PREC.access,
        seq(
          field("name", choice($.identifier, alias($._callee, $.expression))),
          "(",
          field("arguments", commaSep($.expression)),
          ")",
        ),
      ),

    _callee: ($) =>
      choice(
        $.function,
        $.parenthesized_expression,
        $.subscript_expression,
        $.field_expression,
        $.array,
        $.object,
        $.string,
      ),
  },
});

/** A comma-separated list with an optional trailing comma. */
function commaSep(rule) {
  return optional(seq(rule, repeat(seq(",", rule)), optional(",")));
}
