// 開発用。クラウドの Linux で、保存と読み込みを確かめる。iPad では ios/Store.swift が同じことをする。
use super::api::{Context, LoadFilesArgs, Operations, RemoveFileArgs, SaveFileArgs};
use std::{env, fs, io, path::PathBuf};

#[derive(Default)]
pub struct Provider;

impl Operations for Provider {
    fn load_files(&mut self, _: &Context, _: LoadFilesArgs) -> Result<String, String> {
        joined_files().map_err(|e| e.to_string())
    }
    fn save_file(&mut self, _: &Context, args: SaveFileArgs) -> Result<bool, String> {
        save(&args.name, &args.text).map(|()| true).map_err(|e| e.to_string())
    }
    fn remove_file(&mut self, _: &Context, args: RemoveFileArgs) -> Result<bool, String> {
        works_folder()
            .map(|folder| fs::remove_file(folder.join(args.name + ".txt")).is_ok())
            .map_err(|e| e.to_string())
    }
}

fn works_folder() -> io::Result<PathBuf> {
    let base = env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(env::temp_dir);
    let folder = base.join("tsukurime-works");
    fs::create_dir_all(&folder).map(|()| folder)
}

fn save(name: &str, text: &str) -> io::Result<()> {
    let folder = works_folder()?;
    let draft = folder.join(format!("{name}.new"));
    fs::write(&draft, text)?;
    fs::rename(draft, folder.join(format!("{name}.txt")))
}

fn joined_files() -> io::Result<String> {
    let mut files = fs::read_dir(works_folder()?)?
        .map(|entry| entry.map(|e| e.path()))
        .collect::<io::Result<Vec<_>>>()?;
    files.retain(|path| path.extension().is_some_and(|e| e == "txt"));
    files.sort();
    files
        .iter()
        .map(|path| {
            let name = path.file_stem().unwrap_or_default().to_string_lossy();
            fs::read_to_string(path).map(|text| format!("=== {name}\n{text}"))
        })
        .collect::<io::Result<Vec<_>>>()
        .map(|parts| parts.join("\n"))
}
