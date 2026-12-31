import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FileUpload from "@/app/components/shared/FileUpload";

describe("FileUpload completed state", () => {
  it("shows a previously processed document while allowing replacement", () => {
    const html = renderToStaticMarkup(
      React.createElement(FileUpload, {
        fieldName: "i20-document",
        onFileUpload: jest.fn(),
        completedLabel: "I-20 processed in this draft",
        buttonText: "Choose document",
      })
    );

    expect(html).toContain("I-20 processed in this draft");
    expect(html).toContain("Processed");
    expect(html).toContain("Change file");
    expect(html).toContain("upload a replacement document");
  });

  it("keeps the empty uploader state when there is no processed document", () => {
    const html = renderToStaticMarkup(
      React.createElement(FileUpload, {
        fieldName: "i20-document",
        onFileUpload: jest.fn(),
        buttonText: "Choose document",
      })
    );

    expect(html).toContain("Choose document");
    expect(html).not.toContain("Processed");
  });
});
