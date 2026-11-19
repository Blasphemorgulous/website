"use client";

import React, { useEffect } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { Markdown } from "@tiptap/markdown";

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
        <Btn title="Judul" active={state?.h2} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          Judul
        </Btn>
        <Btn title="Sub-judul" active={state?.h3} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          Sub-judul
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
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
