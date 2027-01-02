"use client";

import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Root, Nodes } from "mdast";

// Expand text after parsing so a project name cannot create markup or change a link.
export function WelcomeMarkdown({ markdown, project, now }: {
  markdown: string; project: string; now: Date;
}) {
  function variables() {
    function expand(node: Nodes) {
      if (node.type === "text") {
        node.value = node.value.replace(/\{\{(project|date|time)\}\}/g, (_, key) =>
          key === "project" ? project : key === "date" ? now.toLocaleDateString() :
            now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }));
      } else if ("children" in node) node.children.forEach(expand);
    }
    return (tree: Root) => expand(tree);
  }
  return (
    <Markdown skipHtml remarkPlugins={[remarkGfm, variables]} components={{
      img: ({ alt }) => <>{alt}</>,
      a: ({ href, children }) => href && /^https?:\/\//i.test(href)
        ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
        : <>{children}</>,
    }}>{markdown}</Markdown>
  );
}

export function PluginWelcome({ cwd, project }: { cwd: string; project: string }) {
  const [data, setData] = useState<{ blocks: string[]; now: Date }>();
  useEffect(() => {
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      const controller = request = new AbortController();
      const { signal } = controller;
      try {
        const response = await fetch("/api/plugins/welcome?cwd=" + encodeURIComponent(cwd), { signal });
        const blocks = response.ok ? await response.json() : [];
        if (!signal.aborted && Array.isArray(blocks)) {
          setData({ blocks: blocks.filter(item => typeof item === "string"), now: new Date() });
        }
      } catch {
        if (!signal.aborted) setData(undefined);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("plugins:changed", refresh);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("plugins:changed", refresh);
    };
  }, [cwd]);

  if (!data?.blocks.length) return null;
  return (
    <div className="plugin-welcome">
      {data.blocks.map((markdown, index) => (
        <div className="markdown-body" key={index}>
          <WelcomeMarkdown markdown={markdown} project={project} now={data.now} />
        </div>
      ))}
    </div>
  );
}
