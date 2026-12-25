//! DWG to DXF for Plot. acadrust (MPL-2.0) reads the DWG unmodified; this crate only
//! hands its document to acadrust's own DXF writer, so Plot's DXF reader does the rest.

use std::cell::Cell;
use std::io::Cursor;
use wasm_bindgen::prelude::*;

thread_local! {
    static SKIPPED: Cell<u32> = const { Cell::new(0) };
}

/// Reads a DWG and returns the same drawing as ASCII DXF bytes, with the number of object
/// records the reader skipped (failsafe). A file whose objects can't be read at all is an error.
pub fn convert(bytes: &[u8]) -> Result<(Vec<u8>, usize), String> {
    let options = acadrust::DwgReadOptions::failsafe();
    let outcome = acadrust::DwgReader::from_stream_with_options(Cursor::new(bytes), options)
        .read_with_stats()
        .map_err(|e| e.to_string())?;
    if !outcome.stats.record_stream_read {
        let why = outcome.stats.diagnostics.first().map(|d| d.message.clone());
        return Err(why.unwrap_or_else(|| "the file's objects could not be read".into()));
    }
    let mut out = Vec::new();
    acadrust::DxfWriter::new(&outcome.document)
        .write_to_writer(&mut out)
        .map_err(|e| e.to_string())?;
    Ok((out, outcome.stats.skipped_source_records))
}

/// The DWG as ASCII DXF bytes; `last_skipped` then says how many records were left out.
#[wasm_bindgen]
pub fn dwg_to_dxf(bytes: &[u8]) -> Result<Vec<u8>, JsError> {
    SKIPPED.with(|s| s.set(0));
    let (dxf, skipped) = convert(bytes).map_err(|e| JsError::new(&e))?;
    SKIPPED.with(|s| s.set(u32::try_from(skipped).unwrap_or(u32::MAX)));
    Ok(dxf)
}

#[wasm_bindgen]
pub fn last_skipped() -> u32 {
    SKIPPED.with(Cell::get)
}
