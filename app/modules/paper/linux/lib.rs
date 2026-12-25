// 開発用。クラウドの Linux で、紙の割り付けを目で確かめる。1枚を1つの SVG にして残す。iPad では ios/Paper.swift が、選んだ形のファイルにする。
use super::api::{Context, Operations, SharePaperArgs};
use std::{env, fs, io, path::PathBuf};

#[derive(Default)]
pub struct Provider;

impl Operations for Provider {
    fn share_paper(&mut self, _: &Context, args: SharePaperArgs) -> Result<bool, String> {
        save(&args.pages).map(|()| true).map_err(|e| e.to_string())
    }
}

fn save(pages: &str) -> io::Result<()> {
    let folder = env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(env::temp_dir).join("tsukurime-paper");
    fs::create_dir_all(&folder)?;
    pages
        .split("page\t")
        .skip(1)
        .enumerate()
        .try_for_each(|(i, page)| fs::write(folder.join(format!("page-{}.svg", i + 1)), svg(page)))
}

fn svg(page: &str) -> String {
    let mut lines = page.lines();
    let size: Vec<&str> = lines.next().unwrap_or_default().split('\t').collect();
    let (wide, tall) = (size.first().unwrap_or(&"0"), size.get(1).unwrap_or(&"0"));
    let (body, _) = lines.fold((String::new(), String::from("0 0")), |(body, at), line| {
        let parts: Vec<&str> = line.split('\t').collect();
        match parts.as_slice() {
            ["at", x, y] => (body, format!("{x} {y}")),
            ["clip", x, y, w, h] => (body.clone() + &format!("</g><clipPath id='c{0}'><rect x='{x}' y='{y}' width='{w}' height='{h}'/></clipPath><g clip-path='url(#c{0})'>\n", body.len()), at),
            ["fill", color, d] => (body + &format!("<path transform='translate({at})' fill='{color}' d='{d}'/>\n"), at),
            ["line", color, width, d] => {
                (body + &format!("<path transform='translate({at})' fill='none' stroke='{color}' stroke-width='{width}' stroke-linecap='round' stroke-linejoin='round' d='{d}'/>\n"), at)
            }
            ["text", anchor, size, x, y, text] => {
                let text = text.replace('&', "&amp;").replace('<', "&lt;");
                (body + &format!("<text transform='translate({at})' font-family='Noto Sans CJK JP' text-anchor='{anchor}' font-size='{size}' x='{x}' y='{y}'>{text}</text>\n"), at)
            }
            _ => (body, at),
        }
    });
    format!("<svg xmlns='http://www.w3.org/2000/svg' width='{wide}' height='{tall}' viewBox='0 0 {wide} {tall}'><rect width='100%' height='100%' fill='white'/><g>{body}</g></svg>")
}
