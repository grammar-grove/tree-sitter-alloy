
; Literals
; --------

(boolean) @boolean
(comment) @comment
(string) @string
(escape_sequence) @string.escape
(number) @constant.number
(null) @constant.builtin

; Punctuation
; -----------

[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
]  @punctuation.bracket

[
  "."
  ","
] @punctuation.delimiter

[
  "="
  "!"
  "-"
  "+"
  "*"
  "/"
  "%"
  "^"
  "=="
  "!="
  "<"
  "<="
  ">"
  ">="
  "&&"
  "||"
] @operator

; Function definitions
;---------------------

(function
  name: (identifier) @function)


(attribute (identifier) @variable.other.member)
(block (identifier) @type.builtin)
