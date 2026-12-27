// SwiftLint と swiftc をここに入れられないので、構文だけを tree-sitter で確かめる。型や規則は Mac で確かめる。
// 先に npm install --prefix /tmp/swift-parsers tree-sitter tree-sitter-swift をしておく。ほかの場所に入れたら、PARSERS で渡す
import { createRequire } from "module";
import fs from "fs";
const req = createRequire(`${process.env.PARSERS ?? "/tmp/swift-parsers"}/`);
const Parser = req("tree-sitter");
const parser = new Parser();
parser.setLanguage(req("tree-sitter-swift"));
const errorsIn = (node) => (node.type === "ERROR" || node.isMissing ? [node] : node.children.flatMap(errorsIn));
const results = process.argv.slice(2).map((file) => ({ file, errors: errorsIn(parser.parse(fs.readFileSync(file, "utf8")).rootNode) }));
results.forEach(({ file, errors }) => {
  errors.forEach((e) => console.log(`${file}:${e.startPosition.row + 1}:${e.startPosition.column + 1} ${JSON.stringify(e.text.slice(0, 80))}`));
  console.log(`${file}: ${errors.length === 0 ? "構文の誤りなし" : `誤り ${errors.length} 件`}`);
});
process.exit(results.some((r) => r.errors.length > 0) ? 1 : 0);
