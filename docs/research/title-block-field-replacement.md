# Replacing a Job Number in the Plot Title Block

## Recommendation

Replace **Project Number** with **Issue Date**.

Example:

| Field | Value |
| --- | --- |
| Issue Date | 2026-08-21 |

This is the strongest fit for the current Eastern DataComm block because:

- Eastern DataComm does not need to invent a project, job, proposal, contract, purchase-order, or billing number.
- The current block has no main issue-date field.
- The revision table records the dates of individual changes. The issue date states when the current drawing was released for its stated use.
- ISO 7200 treats the date of issue as a required identifying field. It defines it as the date a document or later version is officially released and says it matters for traceability.
- Professional public-sector title blocks also carry a main date apart from revision dates.

There is no honest non-number field that is equivalent to a unique job number. A job number identifies and indexes a project. If Eastern DataComm has no such identifier, the right move is to use the space for other standard drawing data, not to make up an ID.

## Evidence

### ISO 7200

[ISO 7200:2004](https://www.iso.org/standard/35446.html) is the current international standard for data fields in technical-document title blocks. ISO says the standard defines field names, contents, and lengths to support document exchange and reuse.

The [Bureau of Indian Standards adoption of ISO 7200](https://law.resource.org/pub/in/bis/S01/is.11665.2010.pdf) publishes the field list without changes to the ISO text. Its identifying fields are:

- legal owner;
- identification number;
- revision index;
- **date of issue**;
- sheet number;
- total sheets; and
- language code.

The same standard says the identification number must be unique within the owner firm. That rule rules out a made-up `Project Number: None` as an identifier. It also says the issue date applies to the first release and every later released version and supports traceability.

ISO 7200 also lists these other title-block fields:

- document type;
- document status;
- responsible department;
- technical reference;
- creator;
- approval person;
- page and total pages; and
- paper size.

### Professional drawing standards and published drawings

- The [Los Alamos National Laboratory CAD manual](https://engstandards.lanl.gov/CSM/pdfs/CSM200-R5.2.pdf) says an improvised sketch title block needs a project ID **if applicable**, plus its drawing number, titles, sheet number if applicable, author, and date. This is direct support for omitting a project ID when the firm has none.
- The [Maryland Aviation Administration CAD standard](https://public.airportal.maa.maryland.gov/PEGS/Volume_1_-_AIRPortal/Chapter_03_CAD_Standards/3_4_Drawing_Requirements.htm) lists date as standard title-block data apart from its revision number, revision dates, and revision descriptions.
- An [official Siemens engineering drawing](https://cache.industry.siemens.com/dl/files/543/59401543/att_53104/v1/PJU_0212_en.pdf) uses designation, type, scale, sheet, date, drawn by, checked by, and approved by fields. This shows that a useful professional block does not need to devote every cell to a project-level number.
- A published [U.S. Air Force construction set](https://govtribe.com/file/government-file/xtlf211052-construction-drawings-dot-pdf) shows `DESIGN STAGE: ISSUED FOR CONSTRUCTION` in addition to project number, date, drawn by, and checked by. This supports status as a real field, but not as the first choice in Plot because the current Schneider-based block already says `For Record`.

## Ranked options for Eastern DataComm

1. **Issue Date** — best choice for the present block. It is standard, short, useful for each release, and not based on a number EDC may not have.
2. **Document Type** — use values such as `Shop Drawing`, `Proposal Drawing`, or `Record Drawing`. ISO 7200 calls this a required administrative field. It helps filing, but repeats the same value on most pages in a set.
3. **Sheet** — use `1 of 8`, for example. ISO 7200 requires the sheet number and treats total sheets as optional. This helps users see whether they have the full set. It may overlap with `Drawing Number: B01` unless Plot defines the difference clearly.
4. **Issued For** — use `Review`, `Approval`, `Construction`, or `Record`. This is standard and useful, but the current title block already has `For Record`. Use one status field, not two.
5. **Technical Contact** — ISO 7200 allows a technical reference who can answer questions. It can go stale and is weaker than the issue date for a permanent drawing record.

## Fields not to use as substitutes

- **Project Manager**: not an identifier and can change during the job.
- **Client PO Number**: belongs to the client and may not exist or may cover more than one drawing set.
- **Proposal, quote, contract, or billing number**: use only when EDC confirms that the value exists and remains tied to the project.
- **Discipline or system**: the current block already has `Systems Description`.
- **Prepared By or Approved By**: the revision table already has `BY` and `APP` columns.

## Plot rule

- Show **Issue Date** in the former project-number cell.
- Store the date as `YYYY-MM-DD` even if the print format later uses `M/D/YYYY`.
- Keep the latest release date in the field and keep the full change history in the revision table.
- If EDC later confirms a stable company project ID, add it as a distinct field. Do not rename the issue date or reuse another number.
