import { parsePassportText } from "@/lib/document-ocr/passportExtraction";

function overlayLine(text: string, top: number, left = 195) {
  let wordLeft = left;
  const words = text.split(/\s+/).map((WordText) => {
    const word = {
      WordText,
      Left: wordLeft,
      Top: top,
      Width: WordText.length * 8,
      Height: 12,
    };
    wordLeft += word.Width + 4;
    return word;
  });

  return { LineText: text, Words: words, MinTop: top, MaxHeight: 12 };
}

describe("Pakistani passport visual name extraction", () => {
  it("ignores the passport heading and country code when names are not labeled", () => {
    const lines = [
      overlayLine("ISLAMIC REPUBLIC OF", 121, 25),
      overlayLine("PAK", 129, 268),
      overlayLine("PAKISTAN", 137, 23),
      overlayLine("PASSPORT", 176, 58),
      overlayLine("MUKHTAR", 152),
      overlayLine("Given!", 168),
      overlayLine("SYEDA FAREEHA", 176),
      overlayLine("PAKISTANI", 200),
      overlayLine("10 FEB 1984", 223),
    ];
    const rawText = lines.map((line) => line.LineText).join("\n");
    const result = parsePassportText(rawText, [{ page: 1, lines }]);

    expect(result.extracted.surname.value).toBe("MUKHTAR");
    expect(result.extracted.givenNames.value).toBe("SYEDA FAREEHA");
    expect(result.extracted.nationality.value).toBe("PAKISTANI");
    expect(result.extracted.dateOfBirth.value?.iso).toBe("1984-02-10");
  });

  it("uses MRZ names instead of conflicting visual text when available", () => {
    const mrzNameLine = "P<PAKMUKHTAR<<SYEDA<FAREEHA".padEnd(44, "<");
    const mrzDataLine = "AP0341892" + "0PAK8402100F2605010".padEnd(35, "<");
    const result = parsePassportText(
      `${mrzNameLine}\n${mrzDataLine}`,
      [
        {
          page: 1,
          lines: [
            overlayLine("WRONGNAME", 152),
            overlayLine("OTHERNAME", 176),
          ],
        },
      ]
    );

    expect(result.extracted.surname.value).toBe("MUKHTAR");
    expect(result.extracted.givenNames.value).toBe("SYEDA FAREEHA");
  });

  it("preserves visual and MRZ sources when names conflict", () => {
    const mrzNameLine = "P<PAKKHAN<<HAMMAD".padEnd(44, "<");
    const mrzDataLine = "AP0341892" + "0PAK8402100F2605010".padEnd(35, "<");
    const result = parsePassportText(
      `${mrzNameLine}\n${mrzDataLine}`,
      [
        {
          page: 1,
          lines: [
            overlayLine("KHAN", 152),
            overlayLine("ALI", 176),
          ],
        },
      ],
    );

    expect(result.extracted.mrz.value).toBeTruthy();
    expect(result.extracted.visualText.value).toBeTruthy();
    expect(result.warnings.some((warning) => warning.code === "VISUAL_MRZ_MISMATCH")).toBe(true);
  });
});
