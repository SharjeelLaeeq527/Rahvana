import type { Field } from "./types";

export const formId = "ds160";
export const formTitle = "Form DS-160";
export const formSubtitle = "Nonimmigrant Visa Application";

const generateOtherNamesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const surnameKey = i === 1 ? "S01-Q005_OtherSurnames" : `S01-Q005_OtherSurnames_${i}`;
    const givenKey = i === 1 ? "S01-Q006_OtherGivenNames" : `S01-Q006_OtherGivenNames_${i}`;
    fields.push({
      key: `S01-OtherName_${i}_note`,
      pdfKey: "",
      label: `Other Name ${i}`,
      type: "hidden",
      section: "SECTION 1: Personal Information - Name and Identity",
      condition: (data: Record<string, string>) =>
        data["S01-Q004_HasOtherNames"] === "Yes" && Number(data["S01-OtherNames_count"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What other family names (surnames) have you used?",
          originalLabel: "Other Surnames Used (maiden, religious, professional, aliases, etc.)",
          type: "text",
          section: "SECTION 1: Personal Information - Name and Identity",
          placeholder: "Enter other surname",
          tooltip: `- Enter the other surname you have used
- Include maiden names, previous married names, religious names, professional names, or aliases
- If you only have another surname to report, use your current given names in the given-names field`,
        },
        {
          key: givenKey,
          pdfKey: givenKey,
          label: "What other given names (first or middle names) have you used?",
          originalLabel: "Other Given Names Used",
          type: "text",
          section: "SECTION 1: Personal Information - Name and Identity",
          placeholder: "Enter other given names",
          tooltip: `- Enter the other first or middle names you have used
- If you only have other given names to report, use your current surname in the surname field`,
        },
      ],
    });
  }
  return fields;
};

const generateOtherNationalitiesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const natKey = i === 1 ? "S02-Q003_OtherNationality" : `S02-Q003_OtherNationality_${i}`;
    const hasPassportKey =
      i === 1
        ? "S02-Q004_HasOtherNationalityPassport"
        : `S02-Q004_HasOtherNationalityPassport_${i}`;
    const passportNumKey =
      i === 1
        ? "S02-Q005_OtherNationalityPassportNumber"
        : `S02-Q005_OtherNationalityPassportNumber_${i}`;

    fields.push({
      key: `S02-OtherNationality_${i}_note`,
      pdfKey: "",
      label: `Other Nationality ${i}`,
      type: "hidden",
      section: "SECTION 2: Personal Information - Nationality and Identification",
      condition: (data: Record<string, string>) =>
        data["S02-Q002_HasOtherNationalities"] === "Yes" &&
        Number(data["S02-OtherNationalities_count"]) >= i,
      subQuestions: [
        {
          key: natKey,
          pdfKey: natKey,
          label: "Which other country or region are you, or were you previously, a citizen of?",
          originalLabel: "Other Country/Region of Origin (Nationality)",
          type: "select",
          section: "SECTION 2: Personal Information - Nationality and Identification",
          placeholder: "Select other nationality",
          tooltip: `- Select each additional country or region whose nationality you currently hold or previously held
- Include nationalities you have formally or legally relinquished
- If a former country no longer exists, select the currently recognized country for that location`,
        },
        {
          key: hasPassportKey,
          pdfKey: hasPassportKey,
          label: "Do you have a passport for this other country or nationality?",
          originalLabel:
            "Do you hold a passport for the other country/region of origin (nationality) above?",
          type: "radio",
          section: "SECTION 2: Personal Information - Nationality and Identification",
          tooltip: `- Select Yes if you hold a passport issued by this additional country
- Select No if you do not hold a passport for this nationality`,
          options: [
            { label: "Yes", value: "Yes", pdfKey: `${hasPassportKey}_Yes` },
            { label: "No", value: "No", pdfKey: `${hasPassportKey}_No` },
          ],
        },
        {
          key: passportNumKey,
          pdfKey: passportNumKey,
          label: "What is the passport number for this other nationality?",
          originalLabel: "Passport Number",
          type: "text",
          section: "SECTION 2: Personal Information - Nationality and Identification",
          placeholder: "Enter passport number",
          tooltip: `- Enter the passport number issued by this additional country
- Make sure the number matches the passport document
- Complete this field when you answered Yes to the passport question`,
          condition: (data: Record<string, string>) => data[hasPassportKey] === "Yes",
        },
      ],
    });
  }
  return fields;
};

const generateOtherPermanentResidenceFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const countryKey =
      i === 1
        ? "S02-Q007_OtherPermanentResidentCountry"
        : `S02-Q007_OtherPermanentResidentCountry_${i}`;

    fields.push({
      key: `S02-OtherPermanentResidence_${i}_note`,
      pdfKey: "",
      label: `Other Permanent Residence ${i}`,
      type: "hidden",
      section: "SECTION 2: Personal Information - Nationality and Identification",
      condition: (data: Record<string, string>) =>
        data["S02-Q006_HasOtherPermanentResidence"] === "Yes" &&
        Number(data["S02-OtherPermanentResidence_count"]) >= i,
      subQuestions: [
        {
          key: countryKey,
          pdfKey: countryKey,
          label: "Which other country or region are you a permanent resident of?",
          originalLabel: "Other Permanent Resident Country/Region",
          type: "select",
          section: "SECTION 2: Personal Information - Nationality and Identification",
          placeholder: "Select country of permanent residence",
          tooltip: `- Select each country where you have been legally granted permanent residence
- Permanent residence must allow you to live and work without a time limitation`,
        },
      ],
    });
  }
  return fields;
};

export const formFields: Field[] = [
  // ============================================================
  // SECTION 1: PERSONAL INFORMATION 1
  // ============================================================

  {
    key: "S01-Q001_Surnames",
    pdfKey: "S01-Q001_Surnames",
    label: "What is your family name (surname/last name)?",
    originalLabel: "Surnames",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    placeholder: "Enter your surname",
    tooltip: `- Enter all surnames exactly as listed in your passport
- If your passport lists only one name, enter that name here
- Do not include your given/first name in this field`,
  },
  {
    key: "S01-Q002_GivenNames",
    pdfKey: "S01-Q002_GivenNames",
    label: "What is your first and middle name (given names)?",
    originalLabel: "Given Names",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    placeholder: "Enter your given names",
    tooltip: `- Enter all given names exactly as listed in your passport
- Include your middle name here if it appears as part of your given names
- If your passport does not include a given name, enter FNU`,
  },
  {
    key: "S01-Q003_NativeAlphabetName",
    pdfKey: "S01-Q003_NativeAlphabetName",
    label: "What is your full name in your native alphabet?",
    keyboardType: "urdu",
    originalLabel: "Full Name in Native Alphabet",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    placeholder: "Enter your name in native script",
    tooltip: `- Enter your full name using your native writing system
- For example, use Urdu, Arabic, Chinese, or another native script where applicable
- Do not enter a Roman/English transliteration`,
  },
  {
    key: "S01-Q003_NativeAlphabetName_NotApplicable",
    pdfKey: "S01-Q003_NativeAlphabetName_NotApplicable",
    label: "Does your native alphabet name not apply, or is the technology unavailable?",
    originalLabel: "Does Not Apply/Technology Not Available",
    type: "checkbox",
    section: "SECTION 1: Personal Information - Name and Identity",
    tooltip: `- Select this only if the native alphabet name does not apply to you or the required writing technology is unavailable
- Do not select this if you can provide your name in your native script`,
  },

  // ------------------------------------------------------------
  // OTHER NAMES
  // ------------------------------------------------------------

  {
    key: "S01-Q004_HasOtherNames",
    pdfKey: "S01-Q004_HasOtherNames",
    label:
      "Have you ever used any other names? (For example, maiden names, religious names, professional names, or aliases.)",
    originalLabel: "Have you ever used other names (i.e., maiden, religious, professional, alias, etc.)?",
    type: "radio",
    section: "SECTION 1: Personal Information - Name and Identity",
    tooltip: `- Include maiden names, previous married names, religious names, professional names, and aliases
- Include any other names by which you have been known
- Select No only if you have never used another name`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S01-Q004_Yes" },
      { label: "No", value: "No", pdfKey: "S01-Q004_No" },
    ],
  },
  {
    key: "S01-OtherNames_count",
    pdfKey: "",
    label: "How many other names have you used?",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) => data["S01-Q004_HasOtherNames"] === "Yes",
  },
  ...generateOtherNamesFields(1, 5),

  // ------------------------------------------------------------
  // TELECODE
  // ------------------------------------------------------------

  {
    key: "S01-Q007_HasTelecode",
    pdfKey: "S01-Q007_HasTelecode",
    label: "Do you have a telecode that represents your name?",
    originalLabel: "Do you have a telecode that represents your name?",
    type: "radio",
    section: "SECTION 1: Personal Information - Name and Identity",
    tooltip: `- Telecodes are four-digit code numbers that represent characters in some non-Roman alphabet names
- Select Yes if you have telecodes representing your name
- Select No if you do not have a telecode`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S01-Q007_Yes" },
      { label: "No", value: "No", pdfKey: "S01-Q007_No" },
    ],
  },
  {
    key: "S01-Q008_TelecodeSurnames",
    pdfKey: "S01-Q008_TelecodeSurnames",
    label: "What is your surname telecode?",
    originalLabel: "Telecode Surnames",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    placeholder: "Enter surname telecode",
    tooltip: `- Enter the telecode representing your surname
- Use the four-digit code associated with the characters in your name`,
    condition: (data: Record<string, string>) =>
      data["S01-Q007_HasTelecode"] === "Yes",
  },
  {
    key: "S01-Q009_TelecodeGivenNames",
    pdfKey: "S01-Q009_TelecodeGivenNames",
    label: "What is your given-name telecode?",
    originalLabel: "Telecode Given Names",
    type: "text",
    section: "SECTION 1: Personal Information - Name and Identity",
    placeholder: "Enter given-name telecode",
    tooltip: `- Enter the telecode representing your given names
- Use the four-digit code associated with the characters in your name`,
    condition: (data: Record<string, string>) =>
      data["S01-Q007_HasTelecode"] === "Yes",
  },

  // ------------------------------------------------------------
  // SEX AND MARITAL STATUS
  // ------------------------------------------------------------

  {
    key: "S01-Q010_Sex",
    pdfKey: "S01-Q010_Sex",
    label: "What is your sex?",
    originalLabel: "Sex",
    type: "radio",
    section: "SECTION 1: Personal Information - Basic Details",
    tooltip: `- Select the sex shown in your passport
- Your answer should match your passport information`,
    options: [
      { label: "Male", value: "Male", pdfKey: "S01-Q010_Male" },
      { label: "Female", value: "Female", pdfKey: "S01-Q010_Female" },
    ],
  },
  {
    key: "S01-Q011_MaritalStatus",
    pdfKey: "S01-Q011_MaritalStatus",
    label: "What is your current marital status?",
    originalLabel: "Marital Status",
    type: "select",
    section: "SECTION 1: Personal Information - Basic Details",
    placeholder: "Select your marital status",
    tooltip: `- Select your current marital status
- If you select OTHER, you must provide an explanation in the field below`,
  },
  {
    key: "S01-Q012_MaritalStatusExplain",
    pdfKey: "S01-Q012_MaritalStatusExplain",
    label: "Please explain your marital status.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 1: Personal Information - Basic Details",
    placeholder: "Explain your marital status",
    tooltip: `- Provide an explanation when you select OTHER as your marital status
- Keep your explanation clear and accurate`,
    condition: (data: Record<string, string>) =>
      data["S01-Q011_MaritalStatus"] === "OTHER",
  },

  // ------------------------------------------------------------
  // DATE AND PLACE OF BIRTH
  // ------------------------------------------------------------

  {
    key: "S01-Q013_DateOfBirth",
    pdfKey: "S01-Q013_DateOfBirth",
    label: "What is your date of birth?",
    originalLabel: "Date",
    type: "date",
    section: "SECTION 1: Personal Information - Birth Information",
    tooltip: `- Enter your date of birth exactly as shown in your passport
- The DS-160 date format is DD-MMM-YYYY
- If the day or month is unknown, enter the information as shown in your passport`,
  },
  {
    key: "S01-Q014_CityOfBirth",
    pdfKey: "S01-Q014_CityOfBirth",
    label: "In which city or town were you born?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 1: Personal Information - Birth Information",
    placeholder: "City or town of birth",
    tooltip: `- Enter the city or town where you were born
- Use the place name currently recognized for your birthplace`,
  },
  {
    key: "S01-Q015_StateProvinceOfBirth",
    pdfKey: "S01-Q015_StateProvinceOfBirth",
    label: "In which state or province were you born?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 1: Personal Information - Birth Information",
    placeholder: "State or province",
    tooltip: `- Enter the state or province where you were born
- If this information does not apply to your birthplace, select Does Not Apply`,
  },
  {
    key: "S01-Q015_StateProvinceNotApplicable",
    pdfKey: "S01-Q015_StateProvinceNotApplicable",
    label: "Does your state or province of birth not apply?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 1: Personal Information - Birth Information",
  },
  {
    key: "S01-Q016_CountryOfBirth",
    pdfKey: "S01-Q016_CountryOfBirth",
    label: "In which country or region were you born?",
    originalLabel: "Country/Region",
    type: "select",
    section: "SECTION 1: Personal Information - Birth Information",
    placeholder: "Select country or region",
    tooltip: `- Select the country or region where you were born
- Choose the name currently used for your birthplace
- Do not select your current country of residence unless you were born there`,
  },

  // ============================================================
  // SECTION 2: PERSONAL INFORMATION 2
  // NATIONALITY AND IDENTIFICATION
  // ============================================================

  // ------------------------------------------------------------
  // COUNTRY OF ORIGIN / NATIONALITY
  // ------------------------------------------------------------

  {
    key: "S02-Q001_Nationality",
    pdfKey: "S02-Q001_Nationality",
    label: "What country are you a citizen or national of?",
    originalLabel: "Country/Region of Origin (Nationality)",
    type: "select",
    section: "SECTION 2: Personal Information - Nationality and Identification",
    placeholder: "Select your nationality",
    tooltip: `- Select the country or region of which you are currently a national
- Nationality means citizenship, not your country of birth or current residence
- If you have multiple nationalities, select your primary nationality here and report the others below`,
  },

  // ------------------------------------------------------------
  // OTHER NATIONALITIES
  // ------------------------------------------------------------

  {
    key: "S02-Q002_HasOtherNationalities",
    pdfKey: "S02-Q002_HasOtherNationalities",
    label:
      "Do you currently have, or have you ever had, citizenship or nationality of another country?",
    originalLabel:
      "Do you hold or have you held any nationality other than the one indicated above on nationality?",
    type: "radio",
    section: "SECTION 2: Personal Information - Nationality and Identification",
    tooltip: `- Include all other nationalities you currently hold or previously held
- Include nationalities you formally or legally gave up in the past
- Include U.S. nationality if applicable
- If you have never held another nationality, select No`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S02-Q002_Yes" },
      { label: "No", value: "No", pdfKey: "S02-Q002_No" },
    ],
  },
  {
    key: "S02-OtherNationalities_count",
    pdfKey: "",
    label: "How many other nationalities do you currently hold or have you previously held?",
    type: "text",
    section: "SECTION 2: Personal Information - Nationality and Identification",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S02-Q002_HasOtherNationalities"] === "Yes",
  },
  ...generateOtherNationalitiesFields(1, 5),

  // ------------------------------------------------------------
  // OTHER PERMANENT RESIDENCE
  // ------------------------------------------------------------

  {
    key: "S02-Q006_HasOtherPermanentResidence",
    pdfKey: "S02-Q006_HasOtherPermanentResidence",
    label:
      "Are you a permanent resident of any country other than your country of nationality?",
    originalLabel:
      "Are you a permanent resident of a country/region other than your country/region of origin (nationality) above?",
    type: "radio",
    section: "SECTION 2: Personal Information - Nationality and Identification",
    tooltip: `- Permanent residence means you have been legally granted permission to live and work in another country without a time limitation
- Do not include countries where you only hold a temporary visa, student visa, or temporary work permit
- Select Yes if you have permanent residence in another country`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S02-Q006_Yes" },
      { label: "No", value: "No", pdfKey: "S02-Q006_No" },
    ],
  },
  {
    key: "S02-OtherPermanentResidence_count",
    pdfKey: "",
    label: "In how many other countries or regions are you a permanent resident?",
    type: "text",
    section: "SECTION 2: Personal Information - Nationality and Identification",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S02-Q006_HasOtherPermanentResidence"] === "Yes",
  },
  ...generateOtherPermanentResidenceFields(1, 5),

  // ------------------------------------------------------------
  // NATIONAL IDENTIFICATION NUMBER
  // ------------------------------------------------------------

  {
    key: "S02-Q008_NationalIdentificationNumber",
    pdfKey: "S02-Q008_NationalIdentificationNumber",
    label: "What is your national identification number?",
    originalLabel: "National Identification Number",
    type: "text",
    section: "SECTION 2: Personal Information - Identification Numbers",
    placeholder: "Enter national identification number",
    tooltip: `- Enter the unique identification number issued to you by your government
- For Pakistani applicants, this generally means your CNIC number
- Enter the number without changing its digits
- If you do not have a national identification number, select Does Not Apply`,
  },
  {
    key: "S02-Q008_NationalIdentificationNumber_NotApplicable",
    pdfKey: "S02-Q008_NationalIdentificationNumber_NotApplicable",
    label: "I do not have a national identification number, or it does not apply to me.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 2: Personal Information - Identification Numbers",
    tooltip: `- Select this if you do not have a national identification number or it does not apply to you
- Leave the identification number field empty when selected`,
  },

  // ------------------------------------------------------------
  // U.S. SOCIAL SECURITY NUMBER
  // ------------------------------------------------------------

  {
    key: "S02-Q009_USSocialSecurityNumber",
    pdfKey: "S02-Q009_USSocialSecurityNumber",
    label:
      "Have you ever been issued a U.S. Social Security Number (SSN)? If yes, what is your number?",
    originalLabel: "U.S. Social Security Number",
    type: "text",
    section: "SECTION 2: Personal Information - Identification Numbers",
    placeholder: "XXX-XX-XXXX",
    tooltip: `- Enter your U.S. Social Security Number if one has been issued to you
- Use the number shown on your Social Security card
- Do not enter your national identification number or ITIN here
- If you have never been issued a U.S. SSN, select Does Not Apply`,
  },
  {
    key: "S02-Q009_USSocialSecurityNumber_NotApplicable",
    pdfKey: "S02-Q009_USSocialSecurityNumber_NotApplicable",
    label: "I have never been issued a U.S. Social Security Number.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 2: Personal Information - Identification Numbers",
    tooltip: `- Select this if you have never been issued a U.S. Social Security Number
- Do not select this if you already have an SSN`,
  },

  // ------------------------------------------------------------
  // U.S. TAXPAYER IDENTIFICATION NUMBER
  // ------------------------------------------------------------

  {
    key: "S02-Q010_USTaxpayerIDNumber",
    pdfKey: "S02-Q010_USTaxpayerIDNumber",
    label:
      "Have you been issued a U.S. Taxpayer Identification Number (TIN)? If yes, what is your number?",
    originalLabel: "U.S. Taxpayer ID Number",
    type: "text",
    section: "SECTION 2: Personal Information - Identification Numbers",
    placeholder: "Enter U.S. Taxpayer ID Number",
    tooltip: `- Enter your U.S. Taxpayer Identification Number if one has been issued to you
- This may include an Individual Taxpayer Identification Number (ITIN)
- Do not enter your Social Security Number in this field
- If you have never been issued a U.S. Taxpayer Identification Number, select Does Not Apply`,
  },
  {
    key: "S02-Q010_USTaxpayerIDNumber_NotApplicable",
    pdfKey: "S02-Q010_USTaxpayerIDNumber_NotApplicable",
    label: "I have never been issued a U.S. Taxpayer Identification Number.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 2: Personal Information - Identification Numbers",
    tooltip: `- Select this if you have never been issued a U.S. Taxpayer Identification Number
- Do not select this if you already have a U.S. TIN`,
  },
];

export const pdfSectionTitles: Record<string, string> = {
  // SECTION 1
  "SECTION 1: Personal Information - Name and Identity": "SECTION 1: PERSONAL INFORMATION",
  "SECTION 1: Personal Information - Basic Details": "SECTION 1: PERSONAL INFORMATION",
  "SECTION 1: Personal Information - Birth Information": "SECTION 1: PERSONAL INFORMATION",

  // SECTION 2
  "SECTION 2: Personal Information - Nationality and Identification":
    "SECTION 2: PERSONAL INFORMATION 2",
  "SECTION 2: Personal Information - Identification Numbers":
    "SECTION 2: PERSONAL INFORMATION 2",
};

export const getInitialFormData = () => {
  const data: Record<string, string> = {};
  formFields.forEach((f) => (data[f.key] = ""));
  return data;
};

export const sectionIntroMessages: Record<string, { greeting: string; message: string }> = {
  "SECTION 1: Personal Information - Name and Identity": {
    greeting: "Let's start with your personal details",
    message:
      "First, we will collect your full legal name, native script name, any other names you have used, and telecode details as they appear on your passport.",
  },
  "SECTION 1: Personal Information - Basic Details": {
    greeting: "Your sex and marital status",
    message:
      "Next, please provide your sex as shown on your passport and your current marital status.",
  },
  "SECTION 1: Personal Information - Birth Information": {
    greeting: "Now, let's talk about your birth information",
    message:
      "We need your date of birth and place of birth (city, state/province, and country) as recorded on your official documents.",
  },
  "SECTION 2: Personal Information - Nationality and Identification": {
    greeting: "Your nationality and residence status",
    message:
      "Please tell us about your current nationality, any other nationalities you hold or have held, and whether you are a permanent resident of another country.",
  },
  "SECTION 2: Personal Information - Identification Numbers": {
    greeting: "Government identification numbers",
    message:
      "Finally for this section, please provide your national identification number and any U.S. Social Security Number or Taxpayer ID Number if applicable.",
  },
};

export const ds160Config = {
  formId,
  formTitle,
  formSubtitle,
  formFields,
};

export default ds160Config;
