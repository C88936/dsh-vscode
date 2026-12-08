---
name: markitdown
description: Convert a PDF, Word, PowerPoint, Excel, HTML, or plain-text file into Markdown the agent can read and cite. Use the markitdown command when it is installed, and fall back to the DSH document tools otherwise.
---

# Convert documents to Markdown

Use this skill when a user points at a document and asks to read, summarize, compare, extract tables from, or turn it into notes. The result is one Markdown file that preserves headings, lists, and tables, so later steps can read it like source text.

## Choose the converter

1. Check whether the `markitdown` command is available: run `markitdown --version` through the shell tool. If it succeeds, use it — it handles PDF, Word, PowerPoint, Excel, HTML, and more in one pass.
2. If the command is missing, use the DSH document tools (`document_read` and related) for Office files and PDFs. Do not install packages without asking; an intranet machine may have no package mirror.
3. If neither path can open the file, report the exact missing command and the file format instead of guessing content.

## Convert

- With `markitdown`: `markitdown "<input>" -o "<output>.md"`. Convert into the session workspace, never into a temporary directory the user cannot find.
- With the document tools: read the document, then write the extracted text to `<name>.md` in the session workspace, keeping heading levels, table rows, and page or slide numbers where the tool reports them.
- Large files: convert first, then read the Markdown in slices. Do not paste a whole converted document into the conversation.

## Report

State the input path, the output path, and which converter ran. List any content the converter could not extract, such as scanned pages without text or embedded images, instead of silently dropping it.
