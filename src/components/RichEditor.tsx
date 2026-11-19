"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";
import Image from "@tiptap/extension-image";
import { uploadImageFile } from "@/lib/imageUpload";

interface RichEditorProps {
  /** Markdown awal. Perubahan prop `resetKey` akan me-reset isi editor. */
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  resetKey?: string | number;
}

/**
 * Editor WYSIWYG: tampilannya memakai class yang sama dengan halaman artikel
 * (`article-detail-body`), dan hasilnya disimpan sebagai Markdown biasa
 * sehingga kompatibel dengan artikel lama.
 */
export function RichEditor({ value, onChange, placeholder, resetKey }: RichEditorProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // Hanya fitur yang didukung renderer artikel
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          protocols: ["http", "https", "mailto"],
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      Markdown,
      Image.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({
        placeholder: placeholder || "Mulai menulis di sini...",
      }),
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: {
        class: "article-detail-body rich-editor-content",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getMarkdown());
    },
  });

  // Reset isi editor dari luar (mis. setelah submit atau ganti artikel)
  useEffect(() => {
    if (!editor) return;
    editor.commands.setContent(value, { contentType: "markdown" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold") ?? false,
      italic: editor?.isActive("italic") ?? false,
      h2: editor?.isActive("heading", { level: 2 }) ?? false,
      h3: editor?.isActive("heading", { level: 3 }) ?? false,
      quote: editor?.isActive("blockquote") ?? false,
      ul: editor?.isActive("bulletList") ?? false,
      ol: editor?.isActive("orderedList") ?? false,
      link: editor?.isActive("link") ?? false,
    }),
  });

  if (!editor) {
    return <div className="rich-editor rich-editor-loading">Memuat editor...</div>;
  }

  const toggleHeadingSingleLine = (level: 2 | 3) => {
    editor
      .chain()
      .focus()
      .command(({ tr, state, dispatch }) => {
        const { $from, $to } = state.selection;
        const parent = $from.parent;
        if (!parent.isTextblock) return true;

        const blockStart = $from.start();
        let breakBefore: { from: number; to: number } | null = null;
        let breakAfter: { from: number; to: number } | null = null;

        parent.forEach((child, offset) => {
          if (child.type.name === "hardBreak") {
            const pos = blockStart + offset;
            const endPos = pos + child.nodeSize;
            if (endPos <= $from.pos) {
              breakBefore = { from: pos, to: endPos };
            } else if (pos >= $to.pos && !breakAfter) {
              breakAfter = { from: pos, to: endPos };
            }
          }
        });

        if (dispatch && (breakBefore || breakAfter)) {
          // Split setelah baris dulu agar offset sebelum tidak bergeser
          if (breakAfter) {
            const ba = breakAfter as { from: number; to: number };
            tr.delete(ba.from, ba.to);
            tr.split(ba.from);
          }
          if (breakBefore) {
            const bb = breakBefore as { from: number; to: number };
            tr.delete(bb.from, bb.to);
            tr.split(bb.from);
          }
        }
        return true;
      })
      .toggleHeading({ level })
      .run();
  };

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Alamat link (https://...)", prev || "https://");
    if (url === null) return;
    if (url.trim() === "" || url.trim() === "https://") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!/^(https?:\/\/|mailto:)/i.test(url.trim())) {
      window.alert("Link harus diawali http://, https://, atau mailto:");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file, 800, 0.72);
      const alt = window.prompt("Keterangan gambar (opsional)", "") || "";
      editor.chain().focus().setImage({ src: url, alt: alt.trim() }).run();
    } catch {
      window.alert("Upload gambar gagal. Coba lagi.");
    } finally {
      setUploading(false);
    }
  };

  const Btn = ({
    active,
    onClick,
    title,
    children,
  }: {
    active?: boolean;
    onClick: () => void;
    title: string;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      title={title}
      aria-pressed={!!active}
      className={active ? "active" : ""}
      // onMouseDown + preventDefault: jaga agar seleksi teks tidak hilang
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      {children}
    </button>
  );

  return (
    <div className="rich-editor">
      <div className="markdown-toolbar rich-editor-toolbar">
        <Btn title="Tebal (Ctrl+B)" active={state?.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
          <b>B</b>
        </Btn>
        <Btn title="Miring (Ctrl+I)" active={state?.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <i>I</i>
        </Btn>
        <span className="rich-editor-sep" />
        <Btn title="Judul Sub-Bab" active={state?.h2} onClick={() => toggleHeadingSingleLine(2)}>
          Judul
        </Btn>
        <Btn title="Sub-judul" active={state?.h3} onClick={() => toggleHeadingSingleLine(3)}>
          Sub-judul
        </Btn>
        <Btn
          title="Kembalikan ke teks paragraf normal"
          onClick={() => editor.chain().focus().setParagraph().run()}
        >
          Normal
        </Btn>
        <span className="rich-editor-sep" />
        <Btn title="Kutipan" active={state?.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          Kutipan
        </Btn>
        <Btn title="Daftar poin" active={state?.ul} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          • Daftar
        </Btn>
        <Btn title="Daftar angka" active={state?.ol} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          1. Daftar
        </Btn>
        <span className="rich-editor-sep" />
        <Btn title="Sisipkan link" active={state?.link} onClick={setLink}>
          Link
        </Btn>
        <Btn title="Sisipkan gambar" onClick={() => !uploading && fileRef.current?.click()}>
          {uploading ? "Mengunggah..." : "Gambar"}
        </Btn>
        <input ref={fileRef} type="file" accept="image/*" onChange={handleImageFile} style={{ display: "none" }} />
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
