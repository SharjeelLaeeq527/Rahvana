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
      section: "SECTION 1: Personal Information",
      condition: (data: Record<string, string>) =>
        data["S01-Q004_HasOtherNames"] === "Yes" && Number(data["S01-OtherNames_count"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What other family names (surnames) have you used?",
          originalLabel: "Other Surnames Used (maiden, religious, professional, aliases, etc.)",
          type: "text",
          section: "SECTION 1: Personal Information",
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
          section: "SECTION 1: Personal Information",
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
      section: "SECTION 2: Personal Information",
      condition: (data: Record<string, string>) =>
        data["S02-Q002_HasOtherNationalities"] === "Yes" &&
        Number(data["S02-OtherNationalities_count"]) >= i,
      subQuestions: [
        {
          key: natKey,
          pdfKey: natKey,
          label: "Which other country or region are you, or were you previously, a citizen of?",
          originalLabel: "Other Country/Region of Origin (Nationality)",
          type: "dropdown",
          section: "SECTION 2: Personal Information",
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
          section: "SECTION 2: Personal Information",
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
          section: "SECTION 2: Personal Information",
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
      section: "SECTION 2: Personal Information",
      condition: (data: Record<string, string>) =>
        data["S02-Q006_HasOtherPermanentResidence"] === "Yes" &&
        Number(data["S02-OtherPermanentResidence_count"]) >= i,
      subQuestions: [
        {
          key: countryKey,
          pdfKey: countryKey,
          label: "Which other country or region are you a permanent resident of?",
          originalLabel: "Other Permanent Resident Country/Region",
          type: "dropdown",
          section: "SECTION 2: Personal Information",
          placeholder: "Select country of permanent residence",
          tooltip: `- Select each country where you have been legally granted permanent residence
- Permanent residence must allow you to live and work without a time limitation`,
        },
      ],
    });
  }
  return fields;
};

const generateAdditionalPhoneNumbersFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const phoneKey =
      i === 1 ? "S03-Q018_AdditionalPhoneNumber" : `S03-Q018_AdditionalPhoneNumber_${i}`;

    fields.push({
      key: `S03-AdditionalPhone_${i}_note`,
      pdfKey: "",
      label: `Additional Phone Number ${i}`,
      type: "hidden",
      section: "SECTION 6: Address and Phone",
      condition: (data: Record<string, string>) =>
        data["S03-Q017_HasAdditionalPhoneNumbers"] === "Yes" &&
        Number(data["S03-AdditionalPhoneNumbers_count"]) >= i,
      subQuestions: [
        {
          key: phoneKey,
          pdfKey: phoneKey,
          label: "What other phone number have you used during the last five years?",
          originalLabel: "Additional Phone Number",
          type: "text",
          inputMode: "tel",
          section: "SECTION 6: Address and Phone",
          placeholder: "Enter additional phone number",
          tooltip: `- Enter another phone number you have used within the last five years
- Include the country code where applicable`,
        },
      ],
    });
  }
  return fields;
};

const generateAdditionalEmailAddressesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const emailKey =
      i === 1 ? "S03-Q021_AdditionalEmailAddress" : `S03-Q021_AdditionalEmailAddress_${i}`;

    fields.push({
      key: `S03-AdditionalEmail_${i}_note`,
      pdfKey: "",
      label: `Additional Email Address ${i}`,
      type: "hidden",
      section: "SECTION 6: Address and Phone",
      condition: (data: Record<string, string>) =>
        data["S03-Q020_HasAdditionalEmailAddresses"] === "Yes" &&
        Number(data["S03-AdditionalEmailAddresses_count"]) >= i,
      subQuestions: [
        {
          key: emailKey,
          pdfKey: emailKey,
          label: "What other email address have you used during the last five years?",
          originalLabel: "Additional Email Address",
          type: "text",
          inputMode: "email",
          section: "SECTION 6: Address and Phone",
          placeholder: "Enter additional email address",
          tooltip: `- Enter another email address you have used during the last five years
- Include personal email accounts that you have used`,
        },
      ],
    });
  }
  return fields;
};

const generateSocialMediaFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const platformKey =
      i === 1 ? "S03-Q023_SocialMediaPlatform" : `S03-Q023_SocialMediaPlatform_${i}`;
    const identifierKey =
      i === 1 ? "S03-Q024_SocialMediaIdentifier" : `S03-Q024_SocialMediaIdentifier_${i}`;

    fields.push({
      key: `S03-SocialMedia_${i}_note`,
      pdfKey: "",
      label: `Social Media Account ${i}`,
      type: "hidden",
      section: "SECTION 6: Address and Phone",
      condition: (data: Record<string, string>) =>
        data["S03-Q022_HasSocialMediaPresence"] === "Yes" &&
        Number(data["S03-SocialMedia_count"]) >= i,
      subQuestions: [
        {
          key: platformKey,
          pdfKey: platformKey,
          label: "Which social media platform or website have you used?",
          originalLabel: "Social Media Provider/Platform",
          type: "dropdown",
          section: "SECTION 6: Address and Phone",
          placeholder: "Select social media platform",
          tooltip: `- Select the social media platform or website you have used during the last five years
- Select the platform name from the available list
- Select NONE only if you have no platform to report`,
          options: [
            { label: "ASK.FM", value: "ASK.FM", pdfKey: `${platformKey}_ASKFM` },
            { label: "DOUBAN", value: "DOUBAN", pdfKey: `${platformKey}_DOUBAN` },
            { label: "FACEBOOK", value: "FACEBOOK", pdfKey: `${platformKey}_FACEBOOK` },
            { label: "FLICKR", value: "FLICKR", pdfKey: `${platformKey}_FLICKR` },
            { label: "GOOGLE+", value: "GOOGLE+", pdfKey: `${platformKey}_GOOGLEPLUS` },
            { label: "INSTAGRAM", value: "INSTAGRAM", pdfKey: `${platformKey}_INSTAGRAM` },
            { label: "LINKEDIN", value: "LINKEDIN", pdfKey: `${platformKey}_LINKEDIN` },
            { label: "MYSPACE", value: "MYSPACE", pdfKey: `${platformKey}_MYSPACE` },
            { label: "PINTEREST", value: "PINTEREST", pdfKey: `${platformKey}_PINTEREST` },
            { label: "QZONE (QQ)", value: "QZONE (QQ)", pdfKey: `${platformKey}_QZONE` },
            { label: "REDDIT", value: "REDDIT", pdfKey: `${platformKey}_REDDIT` },
            { label: "SINA WEIBO", value: "SINA WEIBO", pdfKey: `${platformKey}_SINAWEIBO` },
            {
              label: "TENCENT WEIBO",
              value: "TENCENT WEIBO",
              pdfKey: `${platformKey}_TENCENTWEIBO`,
            },
            { label: "TUMBLR", value: "TUMBLR", pdfKey: `${platformKey}_TUMBLR` },
            { label: "TWITTER", value: "TWITTER", pdfKey: `${platformKey}_TWITTER` },
            { label: "TWOO", value: "TWOO", pdfKey: `${platformKey}_TWOO` },
            { label: "VINE", value: "VINE", pdfKey: `${platformKey}_VINE` },
            { label: "VKONTAKTE (VK)", value: "VKONTAKTE (VK)", pdfKey: `${platformKey}_VK` },
            { label: "YOUKU", value: "YOUKU", pdfKey: `${platformKey}_YOUKU` },
            { label: "YOUTUBE", value: "YOUTUBE", pdfKey: `${platformKey}_YOUTUBE` },
            { label: "NONE", value: "NONE", pdfKey: `${platformKey}_NONE` },
          ],
        },
        {
          key: identifierKey,
          pdfKey: identifierKey,
          label: "What is your username or identifier for this social media platform?",
          originalLabel: "Social Media Identifier",
          type: "text",
          section: "SECTION 6: Address and Phone",
          placeholder: "Enter username or handle",
          tooltip: `- Enter your username, handle, or other unique identifier for the selected platform
- Do not enter your account password
- Enter the identifier associated with the platform selected above`,
          condition: (data: Record<string, string>) => data[platformKey] !== "NONE",
        },
      ],
    });
  }
  return fields;
};

const generateLostPassportsFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const numKey = i === 1 ? "S04-Q012_LostPassportNumber" : `S04-Q012_LostPassportNumber_${i}`;
    const notKnownKey =
      i === 1
        ? "S04-Q012_LostPassportNumber_NotKnown"
        : `S04-Q012_LostPassportNumber_NotKnown_${i}`;
    const authorityKey =
      i === 1
        ? "S04-Q013_LostPassportIssuingAuthority"
        : `S04-Q013_LostPassportIssuingAuthority_${i}`;
    const explainKey =
      i === 1 ? "S04-Q014_LostPassportExplain" : `S04-Q014_LostPassportExplain_${i}`;

    fields.push({
      key: `S04-LostPassport_${i}_note`,
      pdfKey: "",
      label: `Lost or Stolen Passport ${i}`,
      type: "hidden",
      section: "SECTION 4: Passport Information",
      condition: (data: Record<string, string>) =>
        data["S04-Q011_HasLostOrStolenPassport"] === "Yes" &&
        Number(data["S04-LostPassports_count"]) >= i,
      subQuestions: [
        {
          key: numKey,
          pdfKey: numKey,
          label: "What was the passport or travel document number of the lost or stolen passport?",
          originalLabel: "Passport/Travel Document Number",
          type: "text",
          section: "SECTION 4: Passport Information",
          placeholder: "Enter lost passport number",
          tooltip: `- Enter the number of the passport that was lost or stolen
- Do not enter the number of your current passport
- If you do not know the old passport number, select Do Not Know`,
        },
        {
          key: notKnownKey,
          pdfKey: notKnownKey,
          label: "I do not know the passport or travel document number.",
          originalLabel: "Do Not Know",
          type: "checkbox",
          section: "SECTION 4: Passport Information",
          tooltip: `- Select this if you cannot remember or obtain the number of the lost or stolen passport
- Do not guess the passport number`,
        },
        {
          key: authorityKey,
          pdfKey: authorityKey,
          label: "Which country or authority issued the lost or stolen passport?",
          originalLabel: "Country/Authority that Issued Passport/Travel Document",
          type: "dropdown",
          section: "SECTION 4: Passport Information",
          placeholder: "Select issuing country or authority",
          tooltip: `- Select the country or authority that issued the lost or stolen passport
- This may be different from the country where it was lost or stolen`,
        },
        {
          key: explainKey,
          pdfKey: explainKey,
          label: "Please explain what happened to your lost or stolen passport.",
          originalLabel: "Explain",
          type: "textarea",
          section: "SECTION 4: Passport Information",
          placeholder: "Explain how the passport was lost or stolen",
          tooltip: `- Explain how the passport was lost or stolen
- Include relevant details about the incident
- If it was stolen, explain the circumstances of the theft
- If it was lost, explain when and how you discovered it was missing
- Keep your explanation factual and accurate`,
        },
      ],
    });
  }
  return fields;
};

const generateVisitLocationsFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const locationKey = i === 1 ? "S03-Q_VisitLocations" : `S03-Q_VisitLocations_${i}`;

    fields.push({
      key: `S03-VisitLocation_${i}_note`,
      pdfKey: "",
      label: `Visit Location ${i}`,
      type: "hidden",
      section: "SECTION 6: Address and Phone",
      condition: (data: Record<string, string>) =>
        data["S03-Q_TRAVELPLANS"] === "Yes" && Number(data["S03-VisitLocations_count"]) >= i,
      subQuestions: [
        {
          key: locationKey,
          pdfKey: locationKey,
          label: "Which place do you plan to visit in the United States?",
          originalLabel: "Location",
          type: "text",
          section: "SECTION 6: Address and Phone",
          placeholder: "Enter city or place",
          tooltip: `- Enter one city or place you plan to visit during your trip to the United States`,
        },
      ],
    });
  }
  return fields;
};

const purposeOfTripOptions = [
  { label: "FOREIGN GOVERNMENT OFFICIAL (A)", value: "A" },
  { label: "TEMP. BUSINESS PLEASURE VISITOR (B)", value: "B" },
  { label: "ALIEN IN TRANSIT (C)", value: "C" },
  { label: "CNMI WORKER OR INVESTOR (CW/E2C)", value: "CW/E2C" },
  { label: "CREWMEMBER (D)", value: "D" },
  { label: "TREATY TRADER OR INVESTOR (E)", value: "E" },
  { label: "ACADEMIC OR LANGUAGE STUDENT (F)", value: "F" },
  { label: "INTERNATIONAL ORGANIZATION REP./EMP. (G)", value: "G" },
  { label: "TEMPORARY WORKER (H)", value: "H" },
  { label: "FOREIGN MEDIA REPRESENTATIVE (I)", value: "I" },
  { label: "EXCHANGE VISITOR (J)", value: "J" },
  { label: "FIANCÉ(E) OR SPOUSE OF U.S. CITIZEN (K)", value: "K" },
  { label: "INTRACOMPANY TRANSFEREE (L)", value: "L" },
  { label: "VOCATIONAL/NON-ACADEMIC STUDENT (M)", value: "M" },
  { label: "OTHER (N)", value: "N" },
  { label: "NATO STAFF (NATO)", value: "NATO" },
  { label: "ALIEN WITH EXTRAORDINARY ABILITY (O)", value: "O" },
  { label: "INTERNATIONALLY RECOGNIZED ALIEN (P)", value: "P" },
  { label: "CULTURAL EXCHANGE VISITOR (Q)", value: "Q" },
  { label: "RELIGIOUS WORKER (R)", value: "R" },
  { label: "INFORMANT OR WITNESS (S)", value: "S" },
  { label: "VICTIM OF TRAFFICKING (T)", value: "T" },
  { label: "NAFTA PROFESSIONAL (TD/TN)", value: "TD/TN" },
  { label: "VICTIM OF CRIMINAL ACTIVITY (U)", value: "U" },
  { label: "PAROLE BENEFICIARY (PARCIS)", value: "PARCIS" },
];

const specifyVisaCategoryOptions = [
  {
    label: "BUSINESS & TOURISM (TEMPORARY VISITOR) (B1/B2)",
    value: "B1/B2",
  },
  {
    label: "BUSINESS/CONFERENCE (B1)",
    value: "B1",
  },
  {
    label: "TOURISM/MEDICAL TREATMENT (B2)",
    value: "B2",
  },
  {
    label: "ACADEMIC OR LANGUAGE STUDENT (F1)",
    value: "F1",
  },
  {
    label: "VOCATIONAL/NON-ACADEMIC STUDENT (M1)",
    value: "M1",
  },
  {
    label: "EXCHANGE VISITOR (J1)",
    value: "J1",
  },
];

const generatePurposeOfTripFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const purposeKey = `TRAVEL_Q001_PurposeOfTrip_${i}`;
    const specifyKey = `TRAVEL_Q001_Specify_${i}`;

    fields.push({
      key: `TRAVEL_PurposeOfTrip_${i}_note`,
      pdfKey: "",
      label: `Additional Purpose of Trip ${i}`,
      type: "hidden",
      section: "SECTION 3: TRAVEL INFORMATION",
      condition: (data: Record<string, string>) =>
        data["TRAVEL_Q001_HasAdditionalPurpose"] === "Yes" &&
        Number(data["TRAVEL_AdditionalPurpose_count"]) >= i - 1,
      subQuestions: [
        {
          key: purposeKey,
          pdfKey: purposeKey,
          label: "What is the additional purpose of your trip to the United States?",
          originalLabel: "Purpose of Trip to the U.S.",
          type: "dropdown",
          section: "SECTION 3: TRAVEL INFORMATION",
          placeholder: "Select your visa category",
          tooltip: `- Select "TEMP. BUSINESS PLEASURE VISITOR (B)" if applying for a tourist/business visitor visa
- If applying for a different visa, select the appropriate visa class from the options`,
          options: purposeOfTripOptions,
        },
        {
          key: specifyKey,
          pdfKey: specifyKey,
          label: "Specify your visa category",
          originalLabel: "Specify",
          type: "dropdown",
          section: "SECTION 3: TRAVEL INFORMATION",
          placeholder: "Select a specific visa category",
          tooltip: `- Select "BUSINESS & TOURISM (TEMPORARY VISITOR) (B1/B2)" for a standard visitor visa
- If you have selected a different visa class, select the appropriate option here`,
          options: specifyVisaCategoryOptions,
        },
      ],
    });
  }
  return fields;
};

const generateTravelCompanionsFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const surnameKey =
      i === 1 ? "S05-Q004_TravelCompanionSurname" : `S05-Q004_TravelCompanionSurname_${i}`;
    const givenKey =
      i === 1 ? "S05-Q004_TravelCompanionGivenNames" : `S05-Q004_TravelCompanionGivenNames_${i}`;
    const relationshipKey =
      i === 1
        ? "S05-Q004_TravelCompanionRelationship"
        : `S05-Q004_TravelCompanionRelationship_${i}`;

    fields.push({
      key: `S05-TravelCompanion_${i}_note`,
      pdfKey: "",
      label: `Travel Companion ${i}`,
      type: "hidden",
      section: "SECTION 4: Travel Companions",
      condition: (data: Record<string, string>) =>
        data["S05-Q001_OtherPersonsTraveling"] === "Yes" &&
        data["S05-Q002_TravelingAsGroup"] === "No" &&
        Number(data["S05-TravelCompanions_count"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What is this person's last name?",
          originalLabel: "Surnames of Person Traveling With You",
          type: "text",
          section: "SECTION 4: Travel Companions",
          placeholder: "Enter last name",
          tooltip: `- Enter the surname or last name of the person traveling with you`,
        },
        {
          key: givenKey,
          pdfKey: givenKey,
          label: "What is this person's given name?",
          originalLabel: "Given Names of Person Traveling With You",
          type: "text",
          section: "SECTION 4: Travel Companions",
          placeholder: "Enter given names",
          tooltip: `- Enter the first and middle names, if applicable, of the person traveling with you`,
        },
        {
          key: relationshipKey,
          pdfKey: relationshipKey,
          label: "What is your relationship with this person?",
          originalLabel: "Relationship with Person",
          type: "dropdown",
          section: "SECTION 4: Travel Companions",
          placeholder: "Select relationship",
          tooltip: `- Select how this person is related to you`,
          options: [
            { label: "PARENT", value: "PARENT" },
            { label: "SPOUSE", value: "SPOUSE" },
            { label: "CHILD", value: "CHILD" },
            { label: "OTHER RELATIVE", value: "OTHER RELATIVE" },
            { label: "FRIEND", value: "FRIEND" },
            { label: "BUSINESS ASSOCIATE", value: "BUSINESS ASSOCIATE" },
            { label: "OTHER", value: "OTHER" },
          ],
        },
      ],
    });
  }
  return fields;
};

const generatePreviousVisitsFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const dateKey = i === 1 ? "S06-Q002_DateArrived" : `S06-Q002_DateArrived_${i}`;
    const lengthKey = i === 1 ? "S06-Q002_LengthOfStay" : `S06-Q002_LengthOfStay_${i}`;
    const periodKey = i === 1 ? "S06-Q002_TimePeriod" : `S06-Q002_TimePeriod_${i}`;

    fields.push({
      key: `S06-PreviousVisit_${i}_note`,
      pdfKey: "",
      label: `Previous U.S. Visit ${i}`,
      type: "hidden",
      section: "SECTION 5: Previous U.S. Travel Information",
      condition: (data: Record<string, string>) =>
        data["S06-Q001_EverBeenInUS"] === "Yes" && Number(data["S06-PreviousVisits_count"]) >= i,
      subQuestions: [
        {
          key: dateKey,
          pdfKey: dateKey,
          label: "When did you arrive in the United States?",
          originalLabel: "Date Arrived",
          type: "date",
          section: "SECTION 5: Previous U.S. Travel Information",
          placeholder: "DD-MMM-YYYY",
          tooltip: `- Enter the date you arrived in the United States for this visit
- If you are unsure, provide your best estimate`,
        },
        {
          key: lengthKey,
          pdfKey: lengthKey,
          label: "How long did you stay in the United States?",
          originalLabel: "Length of Stay",
          type: "text",
          pattern: "[0-9]*",
          inputMode: "numeric",
          section: "SECTION 5: Previous U.S. Travel Information",
          placeholder: "Enter duration",
          tooltip: `- Enter the number of days, weeks, months, or years you stayed in the United States`,
        },
        {
          key: periodKey,
          pdfKey: periodKey,
          label: "What was the time period of your stay?",
          originalLabel: "Time Period",
          type: "dropdown",
          section: "SECTION 5: Previous U.S. Travel Information",
          placeholder: "Select time period",
          options: [
            { label: "DAY(S)", value: "DAY(S)" },
            { label: "WEEK(S)", value: "WEEK(S)" },
            { label: "MONTH(S)", value: "MONTH(S)" },
            { label: "YEAR(S)", value: "YEAR(S)" },
          ],
        },
      ],
    });
  }
  return fields;
};

const generateUSDriversLicensesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const numKey = i === 1 ? "S06-Q004_DriversLicenseNumber" : `S06-Q004_DriversLicenseNumber_${i}`;
    const unknownKey =
      i === 1
        ? "S06-Q004_DriversLicenseNumberUnknown"
        : `S06-Q004_DriversLicenseNumberUnknown_${i}`;
    const stateKey = i === 1 ? "S06-Q004_DriversLicenseState" : `S06-Q004_DriversLicenseState_${i}`;

    fields.push({
      key: `S06-USDriversLicense_${i}_note`,
      pdfKey: "",
      label: `U.S. Driver's License ${i}`,
      type: "hidden",
      section: "SECTION 5: Previous U.S. Travel Information",
      condition: (data: Record<string, string>) =>
        data["S06-Q001_EverBeenInUS"] === "Yes" &&
        data["S06-Q003_HeldUSDriversLicense"] === "Yes" &&
        Number(data["S06-USDriversLicenses_count"]) >= i,
      subQuestions: [
        {
          key: numKey,
          pdfKey: numKey,
          label: "What is your U.S. driver's license number?",
          originalLabel: "Driver's License Number",
          type: "text",
          section: "SECTION 5: Previous U.S. Travel Information",
          placeholder: "Enter driver's license number",
          tooltip: `- Enter your current or previous U.S. driver's license number
- Select Do Not Know if you cannot remember it`,
        },
        {
          key: unknownKey,
          pdfKey: unknownKey,
          label: "I do not know my driver's license number.",
          originalLabel: "Do Not Know",
          type: "checkbox",
          section: "SECTION 5: Previous U.S. Travel Information",
          tooltip: `- Select this if you cannot remember your U.S. driver's license number`,
          condition: (data: Record<string, string>) => !data[numKey]?.trim(),
        },
        {
          key: stateKey,
          pdfKey: stateKey,
          label: "Which state issued your driver's license?",
          originalLabel: "State of Driver's License",
          type: "dropdown",
          isState: true,
          section: "SECTION 5: Previous U.S. Travel Information",
          placeholder: "Select state",
        },
      ],
    });
  }
  return fields;
};

const generateImmediateRelativesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const surnameKey = i === 1 ? "S08-Q022_RelativeSurname" : `S08-Q022_RelativeSurname_${i}`;
    const givenKey =
      i === 1 ? "S08-Q022_RelativeGivenNames" : `S08-Q022_RelativeGivenNames_${i}`;
    const relationshipKey =
      i === 1 ? "S08-Q022_RelativeRelationship" : `S08-Q022_RelativeRelationship_${i}`;
    const statusKey = i === 1 ? "S08-Q022_RelativeStatus" : `S08-Q022_RelativeStatus_${i}`;

    fields.push({
      key: `S08-ImmediateRelative_${i}_note`,
      pdfKey: "",
      label: `Immediate Relative in U.S. ${i}`,
      type: "hidden",
      section: "SECTION 9: Family Information - Immediate Relatives",
      condition: (data: Record<string, string>) =>
        data["S08-Q021_ImmediateRelativesInUS"] === "Yes" &&
        Number(data["S08-ImmediateRelatives_count"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What is your relative's last name?",
          originalLabel: "Surnames",
          type: "text",
          section: "SECTION 9: Family Information - Immediate Relatives",
          placeholder: "Enter last name",
        },
        {
          key: givenKey,
          pdfKey: givenKey,
          label: "What are your relative's given names?",
          originalLabel: "Given Names",
          type: "text",
          section: "SECTION 9: Family Information - Immediate Relatives",
          placeholder: "Enter given names",
        },
        {
          key: relationshipKey,
          pdfKey: relationshipKey,
          label: "What is your relationship to this relative?",
          originalLabel: "Relationship to You",
          type: "dropdown",
          section: "SECTION 9: Family Information - Immediate Relatives",
          placeholder: "Select relationship",
          options: [
            { label: "SPOUSE", value: "SPOUSE" },
            { label: "FIANCE/FIANCEE", value: "FIANCE/FIANCEE" },
            { label: "CHILD", value: "CHILD" },
            { label: "SIBLING", value: "SIBLING" },
          ],
        },
        {
          key: statusKey,
          pdfKey: statusKey,
          label: "What is your relative's immigration status in the United States?",
          originalLabel: "Relative's Status",
          type: "dropdown",
          section: "SECTION 9: Family Information - Immediate Relatives",
          placeholder: "Select immigration status",
          options: [
            { label: "U.S. CITIZEN", value: "U.S. CITIZEN" },
            {
              label: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
              value: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
            },
            { label: "NONIMMIGRANT", value: "NONIMMIGRANT" },
            { label: "OTHER/I DON'T KNOW", value: "OTHER/I DON'T KNOW" },
          ],
        },
      ],
    });
  }
  return fields;
};

const generateFormerSpousesFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const suffix = i === 1 ? "" : `_${i}`;
    const surnameKey = `S08-Q051_FormerSpouseSurname${suffix}`;
    const givenKey = `S08-Q051_FormerSpouseGivenNames${suffix}`;
    const dobKey = `S08-Q051_FormerSpouseDOB${suffix}`;
    const nationalityKey = `S08-Q051_FormerSpouseNationality${suffix}`;
    const birthCityKey = `S08-Q051_FormerSpouseBirthCity${suffix}`;
    const birthCityUnknownKey = `S08-Q051_FormerSpouseBirthCityUnknown${suffix}`;
    const birthCountryKey = `S08-Q051_FormerSpouseBirthCountry${suffix}`;
    const marriageDateKey = `S08-Q051_DateOfMarriage${suffix}`;
    const marriageEndDateKey = `S08-Q051_DateMarriageEnded${suffix}`;
    const howEndedKey = `S08-Q051_HowMarriageEnded${suffix}`;
    const terminatedCountryKey = `S08-Q051_MarriageTerminatedCountry${suffix}`;

    fields.push({
      key: `S08-FormerSpouse_${i}_note`,
      pdfKey: "",
      label: `Former Spouse ${i}`,
      type: "hidden",
      section: "SECTION 12: Family Information - Former Spouse",
      condition: (data: Record<string, string>) =>
        data["S08-Q049_HasFormerSpouses"] === "Yes" &&
        Number(data["S08-Q050_NumberOfFormerSpouses"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What was your former spouse's last name?",
          originalLabel: "Surnames",
          type: "text",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Former spouse's last name",
        },
        {
          key: givenKey,
          pdfKey: givenKey,
          label: "What were your former spouse's given names?",
          originalLabel: "Given Names",
          type: "text",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Former spouse's given names",
        },
        {
          key: dobKey,
          pdfKey: dobKey,
          label: "What was your former spouse's date of birth?",
          originalLabel: "Date of Birth",
          type: "date",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "DD-MMM-YYYY",
        },
        {
          key: nationalityKey,
          pdfKey: nationalityKey,
          label: "What was your former spouse's nationality?",
          originalLabel: "Country/Region of Origin (Nationality)",
          type: "dropdown",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Select nationality",
          options: [],
        },
        {
          key: birthCityKey,
          pdfKey: birthCityKey,
          label: "In which city or town was your former spouse born?",
          originalLabel: "City",
          type: "text",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Enter city of birth",
        },
        {
          key: birthCityUnknownKey,
          pdfKey: birthCityUnknownKey,
          label: "Do Not Know",
          originalLabel: "Do Not Know",
          type: "checkbox",
          section: "SECTION 12: Family Information - Former Spouse",
          condition: (data: Record<string, string>) => !data[birthCityKey]?.trim(),
        },
        {
          key: birthCountryKey,
          pdfKey: birthCountryKey,
          label: "In which country or region was your former spouse born?",
          originalLabel: "Country/Region",
          type: "dropdown",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Select country/region",
          options: [],
        },
        {
          key: marriageDateKey,
          pdfKey: marriageDateKey,
          label: "When did you marry your former spouse?",
          originalLabel: "Date of Marriage",
          type: "date",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "DD-MMM-YYYY",
        },
        {
          key: marriageEndDateKey,
          pdfKey: marriageEndDateKey,
          label: "When did your marriage with this spouse end?",
          originalLabel: "Date Marriage Ended",
          type: "date",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "DD-MMM-YYYY",
        },
        {
          key: howEndedKey,
          pdfKey: howEndedKey,
          label: "How did your marriage end?",
          originalLabel: "How the Marriage Ended",
          type: "textarea",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Briefly explain how the marriage ended",
          tooltip: `- Briefly explain whether the marriage ended through divorce, annulment, or another circumstance
- Provide accurate information consistent with your legal documents`,
        },
        {
          key: terminatedCountryKey,
          pdfKey: terminatedCountryKey,
          label: "In which country or region was your marriage terminated?",
          originalLabel: "Country/Region Marriage was Terminated",
          type: "dropdown",
          section: "SECTION 12: Family Information - Former Spouse",
          placeholder: "Select country/region",
          options: [],
        },
      ],
    });
  }
  return fields;
};

const generateChildrenFields = (startIndex: number, endIndex: number): Field[] => {
  const fields: Field[] = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const suffix = i === 1 ? "" : `_${i}`;
    const surnameKey = `S08-Q058_ChildSurname${suffix}`;
    const givenKey = `S08-Q058_ChildGivenNames${suffix}`;
    const dobKey = `S08-Q058_ChildDOB${suffix}`;
    const birthCityKey = `S08-Q058_ChildBirthCity${suffix}`;
    const birthCityUnknownKey = `S08-Q058_ChildBirthCityUnknown${suffix}`;
    const birthStateKey = `S08-Q058_ChildBirthStateProvince${suffix}`;
    const birthStateNAKey = `S08-Q058_ChildBirthStateProvinceNotApplicable${suffix}`;
    const birthCountryKey = `S08-Q058_ChildBirthCountry${suffix}`;
    const travelingWithKey = `S08-Q058_ChildTravelingWithApplicant${suffix}`;
    const travelingLaterKey = `S08-Q058_ChildTravelingLater${suffix}`;

    fields.push({
      key: `S08-Child_${i}_note`,
      pdfKey: "",
      label: `Child ${i}`,
      type: "hidden",
      section: "SECTION 14: Family Information - Children",
      condition: (data: Record<string, string>) =>
        data["S08-Q056_HasChildren"] === "Yes" &&
        Number(data["S08-Q057_NumberOfChildren"]) >= i,
      subQuestions: [
        {
          key: surnameKey,
          pdfKey: surnameKey,
          label: "What is your child's last name?",
          originalLabel: "Surnames",
          type: "text",
          section: "SECTION 14: Family Information - Children",
          placeholder: "Child's last name",
          tooltip: "Enter your child's surname.",
        },
        {
          key: givenKey,
          pdfKey: givenKey,
          label: "What are your child's given names?",
          originalLabel: "Given Names",
          type: "text",
          section: "SECTION 14: Family Information - Children",
          placeholder: "Child's first and middle names",
          tooltip: "Enter your child's first and middle names.",
        },
        {
          key: dobKey,
          pdfKey: dobKey,
          label: "When was your child born?",
          originalLabel: "Date of Birth",
          type: "date",
          section: "SECTION 14: Family Information - Children",
          placeholder: "DD-MMM-YYYY",
        },
        {
          key: birthCityKey,
          pdfKey: birthCityKey,
          label: "In which city or town was your child born?",
          originalLabel: "City",
          type: "text",
          section: "SECTION 14: Family Information - Children",
          placeholder: "Enter city of birth",
        },
        {
          key: birthCityUnknownKey,
          pdfKey: birthCityUnknownKey,
          label: "Do Not Know",
          originalLabel: "Do Not Know",
          type: "checkbox",
          section: "SECTION 14: Family Information - Children",
          condition: (data: Record<string, string>) => !data[birthCityKey]?.trim(),
        },
        {
          key: birthStateKey,
          pdfKey: birthStateKey,
          label: "In which state or province was your child born?",
          originalLabel: "State/Province",
          type: "text",
          section: "SECTION 14: Family Information - Children",
          placeholder: "Enter state or province",
        },
        {
          key: birthStateNAKey,
          pdfKey: birthStateNAKey,
          label: "Does Not Apply",
          originalLabel: "Does Not Apply",
          type: "checkbox",
          section: "SECTION 14: Family Information - Children",
          condition: (data: Record<string, string>) => !data[birthStateKey]?.trim(),
        },
        {
          key: birthCountryKey,
          pdfKey: birthCountryKey,
          label: "In which country or region was your child born?",
          originalLabel: "Country/Region",
          type: "dropdown",
          section: "SECTION 14: Family Information - Children",
          placeholder: "Select country/region",
          options: [],
        },
        {
          key: travelingWithKey,
          pdfKey: travelingWithKey,
          label: "Is this child traveling to the United States with you?",
          originalLabel: "Is this child traveling to the United States with you?",
          type: "radio",
          section: "SECTION 14: Family Information - Children",
          options: [
            { label: "Yes", value: "Yes", pdfKey: `${travelingWithKey}_Yes` },
            { label: "No", value: "No", pdfKey: `${travelingWithKey}_No` },
          ],
        },
        {
          key: travelingLaterKey,
          pdfKey: travelingLaterKey,
          label: "Is this child traveling to the U.S. at a later date to join you?",
          originalLabel: "Is this child traveling to the U.S. at a later date to join you?",
          type: "radio",
          section: "SECTION 14: Family Information - Children",
          options: [
            { label: "Yes", value: "Yes", pdfKey: `${travelingLaterKey}_Yes` },
            { label: "No", value: "No", pdfKey: `${travelingLaterKey}_No` },
          ],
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
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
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
    type: "hidden",
    value: "false",
    section: "SECTION 1: Personal Information",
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
    originalLabel:
      "Have you ever used other names (i.e., maiden, religious, professional, alias, etc.)?",
    type: "radio",
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
    placeholder: "Enter surname telecode",
    tooltip: `- Enter the telecode representing your surname
- Use the four-digit code associated with the characters in your name`,
    condition: (data: Record<string, string>) => data["S01-Q007_HasTelecode"] === "Yes",
  },
  {
    key: "S01-Q009_TelecodeGivenNames",
    pdfKey: "S01-Q009_TelecodeGivenNames",
    label: "What is your given-name telecode?",
    originalLabel: "Telecode Given Names",
    type: "text",
    section: "SECTION 1: Personal Information",
    placeholder: "Enter given-name telecode",
    tooltip: `- Enter the telecode representing your given names
- Use the four-digit code associated with the characters in your name`,
    condition: (data: Record<string, string>) => data["S01-Q007_HasTelecode"] === "Yes",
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
    section: "SECTION 1: Personal Information",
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
    type: "dropdown",
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
    placeholder: "Explain your marital status",
    tooltip: `- Provide an explanation when you select OTHER as your marital status
- Keep your explanation clear and accurate`,
    condition: (data: Record<string, string>) => data["S01-Q011_MaritalStatus"] === "OTHER",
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
    section: "SECTION 1: Personal Information",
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
    section: "SECTION 1: Personal Information",
    placeholder: "City or town of birth",
    tooltip: `- Enter the city or town where you were born
- Use the place name currently recognized for your birthplace`,
  },
  {
    key: "S01-Q015_StateProvinceNotApplicable",
    pdfKey: "S01-Q015_StateProvinceNotApplicable",
    label: "Does your state or province of birth not apply?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 1: Personal Information",
  },
  {
    key: "S01-Q015_StateProvinceOfBirth",
    pdfKey: "S01-Q015_StateProvinceOfBirth",
    label: "In which state or province were you born?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 1: Personal Information",
    placeholder: "State or province",
    tooltip: `- Enter the state or province where you were born
- If this information does not apply to your birthplace, select Does Not Apply`,
    condition: (data: Record<string, string>) =>
      data["S01-Q015_StateProvinceNotApplicable"] !== "Yes",
  },
  {
    key: "S01-Q016_CountryOfBirth",
    pdfKey: "S01-Q016_CountryOfBirth",
    label: "In which country or region were you born?",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 1: Personal Information",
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
    type: "dropdown",
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) => data["S02-Q002_HasOtherNationalities"] === "Yes",
  },
  ...generateOtherNationalitiesFields(1, 8),

  // ------------------------------------------------------------
  // OTHER PERMANENT RESIDENCE
  // ------------------------------------------------------------

  {
    key: "S02-Q006_HasOtherPermanentResidence",
    pdfKey: "S02-Q006_HasOtherPermanentResidence",
    label: "Are you a permanent resident of any country other than your country of nationality?",
    originalLabel:
      "Are you a permanent resident of a country/region other than your country/region of origin (nationality) above?",
    type: "radio",
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S02-Q006_HasOtherPermanentResidence"] === "Yes",
  },
  ...generateOtherPermanentResidenceFields(1, 9),

  // ------------------------------------------------------------
  // NATIONAL IDENTIFICATION NUMBER
  // ------------------------------------------------------------

  {
    key: "S02-Q008_NationalIdentificationNumber",
    pdfKey: "S02-Q008_NationalIdentificationNumber",
    label: "What is your national identification number?",
    originalLabel: "National Identification Number",
    type: "text",
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
    placeholder: "XXX-XX-XXXX",
    maxLength: 9,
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
    section: "SECTION 2: Personal Information",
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
    section: "SECTION 2: Personal Information",
    placeholder: "Enter U.S. Taxpayer ID Number",
    tooltip: `- Enter your U.S. Taxpayer Identification Number if one has been issued to you
- This may include an Individual Taxpayer Identification Number (ITIN)
- Do not enter your Social Security Number in this field
- If you have never been issued a U.S. Taxpayer Identification Number, select Does Not Apply`,
  },
  {
    key: "S02-Q010_USTaxpayerIDNumber_NotApplicable",
    pdfKey: "S02-Q010_USTaxpayerIDNumber_NotApplicable",
    label: "I have never been issued a U.S. Taxpayer Identification Number(Does Not Apply).",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 2: Personal Information",
    tooltip: `- Select this if you have never been issued a U.S. Taxpayer Identification Number
- Do not select this if you already have a U.S. TIN`,
  },

  // ============================================================
  // TRAVEL INFORMATION - PURPOSE OF TRIP
  // ============================================================

  {
    key: "TRAVEL_Q001_PurposeOfTrip",
    pdfKey: "TRAVEL_Q001_PurposeOfTrip",
    label: "What is the purpose of your trip to the United States?",
    originalLabel: "Purpose of Trip to the U.S.",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select your visa category",
    tooltip: `- Select "TEMP. BUSINESS PLEASURE VISITOR (B)" if applying for a tourist/business visitor visa
- If applying for a different visa, select the appropriate visa class from the options`,
    options: purposeOfTripOptions,
  },
  {
    key: "TRAVEL_Q001_Specify",
    pdfKey: "TRAVEL_Q001_Specify",
    label: "Specify your visa category",
    originalLabel: "Specify",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select a specific visa category",
    tooltip: `- Select "BUSINESS & TOURISM (TEMPORARY VISITOR) (B1/B2)" for a standard visitor visa
- If you have selected a different visa class, select the appropriate option here`,
    options: specifyVisaCategoryOptions,
  },
  {
    key: "TRAVEL_Q001_HasAdditionalPurpose",
    pdfKey: "",
    label: "Do you have another purpose of trip to the United States?",
    type: "radio",
    section: "SECTION 3: TRAVEL INFORMATION",
    options: [
      { label: "Yes", value: "Yes" },
      { label: "No", value: "No" },
    ],
  },
  {
    key: "TRAVEL_AdditionalPurpose_count",
    pdfKey: "",
    label: "How many additional purposes of trip do you want to add?",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2...",
    condition: (data: Record<string, string>) => data["TRAVEL_Q001_HasAdditionalPurpose"] === "Yes",
  },
  ...generatePurposeOfTripFields(2, 5),

  // ============================================================
  // SECTION 3: ADDRESS AND PHONE INFORMATION
  // ============================================================

  // ------------------------------------------------------------
  // TRAVEL PLANS
  // ---------------SECTION 3: TRAVEL INFORMATION---------------------------------------------

  {
    key: "S03-Q_TRAVELPLANS",
    pdfKey: "S03-Q_TRAVELPLANS",
    label: "Have you made specific travel plans?",
    originalLabel: "Have you made specific travel plans?",
    type: "radio",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "",
    tooltip: `- If you have already booked your flight and hotel, select Yes and provide the details
- If you are unsure about your travel dates, you can provide an estimate`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S03-Q_TRAVELPLANS_Yes" },
      { label: "No", value: "No", pdfKey: "S03-Q_TRAVELPLANS_No" },
    ],
  },
  {
    key: "S03-Q_TravelArrivalDate",
    pdfKey: "S03-Q_TravelArrivalDate",
    label: "When do you plan to arrive in the United States?",
    originalLabel: "Date of Arrival in U.S.",
    type: "date",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "DD-MMM-YYYY",
    tooltip: `- Enter your planned date of arrival in the United States
- If you are unsure, provide an estimated date`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-Q_ArrivalFlight",
    pdfKey: "S03-Q_ArrivalFlight",
    label: "What is your arrival flight number?",
    originalLabel: "Arrival Flight (if known)",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter flight number",
    tooltip: `- Enter your flight number if you already know it
- This field can be left blank if your flight has not been booked`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-Q_ArrivalCity",
    pdfKey: "S03-Q_ArrivalCity",
    label: "Which U.S. city will you arrive in first?",
    originalLabel: "Arrival City",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter arrival city",
    tooltip: `- Enter the first city in the United States where you plan to arrive`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-Q_DepartureDate",
    pdfKey: "S03-Q_DepartureDate",
    label: "When do you plan to leave the United States?",
    originalLabel: "Date of Departure from U.S.",
    type: "date",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "DD-MMM-YYYY",
    tooltip: `- Enter your planned departure date from the United States
- If you are unsure, provide an estimated date`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-Q_DepartureFlight",
    pdfKey: "S03-Q_DepartureFlight",
    label: "What is your departure flight number?",
    originalLabel: "Departure Flight (if known)",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter flight number",
    tooltip: `- Enter your departure flight number if you already know it
- This field can be left blank if your flight has not been booked`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-Q_DepartureCity",
    pdfKey: "S03-Q_DepartureCity",
    label: "Which U.S. city will you leave from?",
    originalLabel: "Departure City",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter departure city",
    tooltip: `- Enter the U.S. city from which you plan to depart`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  {
    key: "S03-VisitLocations_count",
    pdfKey: "",
    label: "How many places do you plan to visit in the United States?",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "Yes",
  },
  ...generateVisitLocationsFields(1, 9),
  {
    key: "S03-Q_IntendedArrivalDate",
    pdfKey: "S03-Q_IntendedArrivalDate",
    label: "When do you intend to arrive in the United States?",
    originalLabel: "Intended Date of Arrival",
    type: "date",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "DD-MMM-YYYY",
    tooltip: `- Select the approximate date on which you intend to arrive in the U.S.
- If you are unsure of your travel plans, please provide an estimate`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "No",
  },
  {
    key: "S03-Q_IntendedLengthOfStay",
    pdfKey: "S03-Q_IntendedLengthOfStay",
    label: "How long do you intend to stay in the United States?",
    originalLabel: "Intended Length of Stay in U.S.",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "E.g. 10",
    tooltip: `- Enter the number of days, weeks, months, or years you intend to spend in the U.S. on this trip
- Select the time unit (Day(s), Week(s), Month(s), Year(s)) in the next question`,
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "No",
  },
  {
    key: "S03-Q_IntendedLengthOfStayUnit",
    pdfKey: "S03-Q_IntendedLengthOfStayUnit",
    label: "What unit of time applies to your intended length of stay?",
    originalLabel: "Intended Length of Stay in U.S. (Unit)",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select unit",
    tooltip: `- Select whether the number you entered above is in Day(s), Week(s), Month(s), or Year(s)`,
    options: [
      { label: "DAY(S)", value: "DAY(S)", pdfKey: "S03-Q_IntendedLengthOfStayUnit_DAYS" },
      { label: "WEEK(S)", value: "WEEK(S)", pdfKey: "S03-Q_IntendedLengthOfStayUnit_WEEKS" },
      { label: "MONTH(S)", value: "MONTH(S)", pdfKey: "S03-Q_IntendedLengthOfStayUnit_MONTHS" },
      { label: "YEAR(S)", value: "YEAR(S)", pdfKey: "S03-Q_IntendedLengthOfStayUnit_YEARS" },
    ],
    condition: (data: Record<string, string>) => data["S03-Q_TRAVELPLANS"] === "No",
  },

  // ------------------------------------------------------------
  // ADDRESS WHERE YOU WILL STAY IN THE U.S.
  // ------------------------------------------------------------

  {
    key: "S03-Q001_StreetAddress1",
    pdfKey: "S03-Q001_StreetAddress1",
    label: "What is the street address where you will stay in the United States?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Hotel, friend, or relative street address",
    tooltip: `- Enter the street address in the United States where you plan to stay (hotel, friend, or relative)
- Include the street number and street name
- If staying at multiple locations, enter the primary or first address where you will stay`,
  },
  {
    key: "S03-Q002_StreetAddress2",
    pdfKey: "S03-Q002_StreetAddress2",
    label:
      "Do you have any additional address details for where you will stay in the U.S.? (Apartment, suite, room, unit, etc.)",
    originalLabel: "Street Address (Line 2) *Optional",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Apartment, suite, unit, floor, etc.",
    tooltip: `- This field is optional
- Enter apartment, suite, unit, room, or other additional address details for your U.S. stay
- Leave blank if you do not have additional address details`,
  },
  {
    key: "S03-Q003_City",
    pdfKey: "S03-Q003_City",
    label: "In which U.S. city will you be staying?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter U.S. city",
    tooltip: `- Enter the U.S. city where your hotel, friend, or relative is located`,
  },
  {
    key: "S03-Q004_StateProvince",
    pdfKey: "S03-Q004_StateProvince",
    label: "In which U.S. state will you be staying?",
    originalLabel: "State",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter U.S. state",
    tooltip: `- Enter the U.S. state where you plan to stay
- If not applicable, select Does Not Apply`,
  },
  {
    key: "S03-Q004_StateProvince_NotApplicable",
    pdfKey: "S03-Q004_StateProvince_NotApplicable",
    label: "Does a state not apply to this address?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 3: TRAVEL INFORMATION",
    condition: (data: Record<string, string>) => !data["S03-Q004_StateProvince"]?.trim(),
  },
  {
    key: "S03-Q005_PostalCode",
    pdfKey: "S03-Q005_PostalCode",
    label: "What is the ZIP code for the U.S. address where you will stay?",
    originalLabel: "ZIP Code (if known)",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter U.S. ZIP code",
    tooltip: `- Enter the 5-digit or 9-digit U.S. ZIP code for where you will stay
- If unknown or not applicable, select Does Not Apply`,
  },
  {
    key: "S03-Q005_PostalCode_NotApplicable",
    pdfKey: "S03-Q005_PostalCode_NotApplicable",
    label: "Does a ZIP code not apply or is it unknown?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 3: TRAVEL INFORMATION",
    condition: (data: Record<string, string>) => !data["S03-Q005_PostalCode"]?.trim(),
  },
  {
    key: "S03-Q006_Country",
    pdfKey: "S03-Q006_Country",
    label: "In which country is this stay address located? (Select United States)",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select United States",
    tooltip: `- Select United States for the address where you will stay during your U.S. trip`,
  },

  // ------------------------------------------------------------
  // TRIP PAYMENT
  // ------------------------------------------------------------

  {
    key: "TRAVEL_Q002_Payer",
    pdfKey: "TRAVEL_Q002_Payer",
    label: "Who will pay for your trip to the United States?",
    originalLabel: "Person/Entity Paying for Your Trip",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select who will pay for your trip",
    tooltip: `- Select the person or organization responsible for paying for your trip to the United States`,
    options: [
      { label: "SELF", value: "SELF" },
      { label: "OTHER PERSON", value: "OTHER PERSON" },
      { label: "PRESENT EMPLOYER", value: "PRESENT EMPLOYER" },
      { label: "EMPLOYER IN THE U.S.", value: "EMPLOYER IN THE U.S." },
      { label: "OTHER COMPANY/ORGANIZATION", value: "OTHER COMPANY/ORGANIZATION" },
    ],
  },
  {
    key: "TRAVEL_Q003_PayerSurname",
    pdfKey: "TRAVEL_Q003_PayerSurname",
    label: "What is the last name of the person paying for your trip?",
    originalLabel: "Surnames of Person Paying for Trip",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter payer's last name",
    tooltip: `- Enter the surname or last name of the person paying for your trip`,
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },
  {
    key: "TRAVEL_Q004_PayerGivenNames",
    pdfKey: "TRAVEL_Q004_PayerGivenNames",
    label: "What are the given names of the person paying for your trip?",
    originalLabel: "Given Names of Person Paying for Trip",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter payer's given names",
    tooltip: `- Enter the first and middle names, if applicable, of the person paying for your trip`,
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },
  {
    key: "TRAVEL_Q005_PayerTelephone",
    pdfKey: "TRAVEL_Q005_PayerTelephone",
    label: "What is the telephone number of the person paying for your trip?",
    originalLabel: "Telephone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter telephone number",
    tooltip: `- Enter the telephone number of the person paying for your trip`,
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },
  {
    key: "TRAVEL_Q006_PayerEmail",
    pdfKey: "TRAVEL_Q006_PayerEmail",
    label: "What is the email address of the person paying for your trip?",
    originalLabel: "Email Address",
    type: "text",
    inputMode: "email",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Enter email address",
    tooltip: `- Enter the email address of the person paying for your trip
- If they do not have an email address, select Does Not Apply`,
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },
  {
    key: "TRAVEL_Q006_PayerEmailNotApplicable",
    pdfKey: "TRAVEL_Q006_PayerEmailNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "",
    tooltip: `- Select this option if the person paying for your trip does not have an email address`,
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },
  {
    key: "TRAVEL_Q007_PayerRelationship",
    pdfKey: "TRAVEL_Q007_PayerRelationship",
    label: "What is your relationship to the person paying for your trip?",
    originalLabel: "Relationship to You",
    type: "dropdown",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Select relationship",
    tooltip: `- Select how the person paying for your trip is related to you`,
    options: [
        { label: "PARENT", value: "PARENT" },
            { label: "SPOUSE", value: "SPOUSE" },
            { label: "CHILD", value: "CHILD" },
            { label: "OTHER RELATIVE", value: "OTHER RELATIVE" },
            { label: "FRIEND", value: "FRIEND" },
            { label: "BUSINESS ASSOCIATE", value: "BUSINESS ASSOCIATE" },
            { label: "OTHER", value: "OTHER" },
    ],
  },
  {
    key: "TRAVEL_Q007_PayerRelationshipOther",
    pdfKey: "TRAVEL_Q007_PayerRelationshipOther",
    label: "Please specify your relationship to the person paying for your trip.",
    originalLabel: "Other Relationship",
    type: "text",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "Specify relationship",
    tooltip: `- Specify how the person paying for your trip is related to you`,
    condition: (data: Record<string, string>) =>
      data["TRAVEL_Q007_PayerRelationship"] === "OTHER",
  },

  {
    key: "TRAVEL_Q008_PayerSameAddress",
    pdfKey: "TRAVEL_Q008_PayerSameAddress",
    label:
      "Is the address of the person paying for your trip the same as your home or mailing address?",
    originalLabel:
      "Is the address of the party paying for your trip the same as your Home or Mailing Address?",
    type: "radio",
    section: "SECTION 3: TRAVEL INFORMATION",
    placeholder: "",
    tooltip: `- Select Yes if the person paying for your trip has the same address as your home or mailing address
- Otherwise, select No`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "TRAVEL_Q008_PayerSameAddress_Yes" },
      { label: "No", value: "No", pdfKey: "TRAVEL_Q008_PayerSameAddress_No" },
    ],
    condition: (data: Record<string, string>) => data["TRAVEL_Q002_Payer"] === "OTHER PERSON",
  },

  // ============================================================
  // SECTION 4: TRAVEL COMPANIONS
  // ============================================================

  {
    key: "S05-Q001_OtherPersonsTraveling",
    pdfKey: "S05-Q001_OtherPersonsTraveling",
    label: "Are there other people traveling with you?",
    originalLabel: "Are there other persons traveling with you?",
    type: "radio",
    section: "SECTION 4: Travel Companions",
    placeholder: "",
    tooltip: `- Select Yes if you are traveling with family, as part of an organized tour, or with a performing group or athletic team
- You do not need to list people traveling with you for employment with the same employer`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S05-Q001_OtherPersonsTraveling_Yes" },
      { label: "No", value: "No", pdfKey: "S05-Q001_OtherPersonsTraveling_No" },
    ],
  },
  {
    key: "S05-Q002_TravelingAsGroup",
    pdfKey: "S05-Q002_TravelingAsGroup",
    label: "Are you traveling as part of a group or organization?",
    originalLabel: "Are you traveling as part of a group or organization?",
    type: "radio",
    section: "SECTION 4: Travel Companions",
    placeholder: "",
    tooltip: `- Select Yes if you are traveling as part of an organized group or organization
- Select No if you are traveling with individual family members or friends`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S05-Q002_TravelingAsGroup_Yes" },
      { label: "No", value: "No", pdfKey: "S05-Q002_TravelingAsGroup_No" },
    ],
    condition: (data: Record<string, string>) => data["S05-Q001_OtherPersonsTraveling"] === "Yes",
  },
  {
    key: "S05-Q003_GroupName",
    pdfKey: "S05-Q003_GroupName",
    label: "What is the name of the group or organization you are traveling with?",
    originalLabel: "Group Name",
    type: "text",
    section: "SECTION 4: Travel Companions",
    placeholder: "Enter group or organization name",
    tooltip: `- Enter the name of the group or organization you are traveling with`,
    condition: (data: Record<string, string>) =>
      data["S05-Q001_OtherPersonsTraveling"] === "Yes" &&
      data["S05-Q002_TravelingAsGroup"] === "Yes",
  },
  {
    key: "S05-TravelCompanions_count",
    pdfKey: "",
    label: "How many people are traveling with you?",
    type: "text",
    section: "SECTION 4: Travel Companions",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    tooltip: `- Enter the number of individual companions traveling with you`,
    condition: (data: Record<string, string>) =>
      data["S05-Q001_OtherPersonsTraveling"] === "Yes" &&
      data["S05-Q002_TravelingAsGroup"] === "No",
  },
  ...generateTravelCompanionsFields(1, 9),

  // ============================================================
  // SECTION 5: PREVIOUS U.S. TRAVEL INFORMATION
  // ============================================================

  // ------------------------------------------------------------
  // 1. PREVIOUS VISITS TO THE UNITED STATES
  // ------------------------------------------------------------

  {
    key: "S06-Q001_EverBeenInUS",
    pdfKey: "S06-Q001_EverBeenInUS",
    label: "Have you ever been in the United States?",
    originalLabel: "Have you ever been in the U.S.?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if you have ever visited or stayed in the United States
- Select No if you have never been to the United States
- If Yes, provide details of your last five U.S. visits
- If you are unsure about exact dates, provide your best estimate`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q001_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q001_No" },
    ],
  },
  {
    key: "S06-PreviousVisits_count",
    pdfKey: "",
    label: "How many times have you visited the United States? (Up to 5 most recent visits)",
    type: "text",
    section: "SECTION 5: Previous U.S. Travel Information",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3... (max 5)",
    condition: (data: Record<string, string>) => data["S06-Q001_EverBeenInUS"] === "Yes",
  },
  ...generatePreviousVisitsFields(1, 5),

  // ------------------------------------------------------------
  // 2. U.S. DRIVER'S LICENSE
  // ------------------------------------------------------------

  {
    key: "S06-Q003_HeldUSDriversLicense",
    pdfKey: "S06-Q003_HeldUSDriversLicense",
    label: "Do you or did you ever hold a U.S. driver's license?",
    originalLabel: "Do you or did you ever hold a U.S. Driver's License?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if you currently hold or previously held a U.S. driver's license
- Select No if you have never held a U.S. driver's license
- If Yes, provide the requested license details`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q003_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q003_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q001_EverBeenInUS"] === "Yes",
  },
  {
    key: "S06-USDriversLicenses_count",
    pdfKey: "",
    label: "How many U.S. driver's licenses do you hold or have you held?",
    type: "text",
    section: "SECTION 5: Previous U.S. Travel Information",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2...",
    condition: (data: Record<string, string>) =>
      data["S06-Q001_EverBeenInUS"] === "Yes" && data["S06-Q003_HeldUSDriversLicense"] === "Yes",
  },
  ...generateUSDriversLicensesFields(1, 5),

  // ------------------------------------------------------------
  // 3. PREVIOUS U.S. VISA
  // ------------------------------------------------------------

  {
    key: "S06-Q005_EverIssuedUSVisa",
    pdfKey: "S06-Q005_EverIssuedUSVisa",
    label: "Have you ever been issued a U.S. visa?",
    originalLabel: "Have you ever been issued a U.S. Visa?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if you have ever been issued a U.S. visa
- Include visas issued for tourism, study, employment, or other purposes
- Select No if you have never been issued a U.S. visa`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q005_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q005_No" },
    ],
  },
  {
    key: "S06-Q006_PreviousVisaDate",
    pdfKey: "S06-Q006_PreviousVisaDate",
    label: "When was your most recent U.S. visa issued?",
    originalLabel: "Date Last Visa Was Issued",
    type: "date",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "DD-MMM-YYYY",
    tooltip: `- Enter the issue date of your most recently issued U.S. visa
- Check the issue date printed on your visa
- Do not enter the expiration date`,
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q007_PreviousVisaNumber",
    pdfKey: "S06-Q007_PreviousVisaNumber",
    label: "What is the visa number of your most recent U.S. visa?",
    originalLabel: "Visa Number",
    type: "text",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Enter visa number",
    tooltip: `- Enter the 8-digit visa number displayed in red on the lower-right side of your U.S. visa
- For a Border Crossing Card, enter the last 12-digit number of the first line of the machine-readable zone
- Select Do Not Know if you cannot identify or remember the number`,
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q007_PreviousVisaNumberUnknown",
    pdfKey: "S06-Q007_PreviousVisaNumberUnknown",
    label: "I do not know my previous U.S. visa number.",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select this if you do not know or cannot identify your previous U.S. visa number`,
    condition: (data: Record<string, string>) =>
      data["S06-Q005_EverIssuedUSVisa"] === "Yes" && !data["S06-Q007_PreviousVisaNumber"]?.trim(),
  },
  {
    key: "S06-Q008_SameVisaType",
    pdfKey: "S06-Q008_SameVisaType",
    label: "Are you applying for the same type of visa?",
    originalLabel: "Are you applying for the same type of visa?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if you are applying for the same visa category as your previous U.S. visa
- Select No if you are applying for a different visa category`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q008_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q008_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q009_SameCountryAndResidence",
    pdfKey: "S06-Q009_SameCountryAndResidence",
    label:
      "Are you applying in the same country or location where your previous visa was issued, and is this country or location your place of principal residence?",
    originalLabel:
      "Are you applying in the same country or location where the visa above was issued, and is this country or location your place of principal of residence?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes only if both conditions are true:
  1. You are applying in the same country or location where your previous visa was issued.
  2. That country or location is your principal place of residence.
- Otherwise, select No`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q009_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q009_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q010_TenPrinted",
    pdfKey: "S06-Q010_TenPrinted",
    label: "Have you been ten-printed?",
    originalLabel: "Have you been ten-printed?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Ten-printed means that you have provided fingerprints for all ten fingers
- This is different from providing fingerprints for only two fingers
- Answer according to your previous U.S. visa application experience`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q010_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q010_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q011_VisaLostOrStolen",
    pdfKey: "S06-Q011_VisaLostOrStolen",
    label: "Has your U.S. visa ever been lost or stolen?",
    originalLabel: "Has your U.S. Visa ever been lost or stolen?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q011_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q011_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q012_VisaLostStolenYear",
    pdfKey: "S06-Q012_VisaLostStolenYear",
    label: "In which year was your U.S. visa lost or stolen?",
    originalLabel: "Enter year Visa was lost or stolen",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 4,
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "YYYY",
    tooltip: `- Enter the year your U.S. visa was lost or stolen`,
    condition: (data: Record<string, string>) =>
      data["S06-Q005_EverIssuedUSVisa"] === "Yes" && data["S06-Q011_VisaLostOrStolen"] === "Yes",
  },
  {
    key: "S06-Q013_VisaLostStolenExplain",
    pdfKey: "S06-Q013_VisaLostStolenExplain",
    label: "Please explain what happened to your lost or stolen U.S. visa.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Explain what happened",
    tooltip: `- Explain when and how your U.S. visa was lost or stolen
- Provide accurate details`,
    condition: (data: Record<string, string>) =>
      data["S06-Q005_EverIssuedUSVisa"] === "Yes" && data["S06-Q011_VisaLostOrStolen"] === "Yes",
  },
  {
    key: "S06-Q014_VisaCancelledOrRevoked",
    pdfKey: "S06-Q014_VisaCancelledOrRevoked",
    label: "Has your U.S. visa ever been cancelled or revoked?",
    originalLabel: "Has your U.S. Visa ever been cancelled or revoked?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q014_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q014_No" },
    ],
    condition: (data: Record<string, string>) => data["S06-Q005_EverIssuedUSVisa"] === "Yes",
  },
  {
    key: "S06-Q015_VisaCancelledRevokedExplain",
    pdfKey: "S06-Q015_VisaCancelledRevokedExplain",
    label: "Please explain why your U.S. visa was cancelled or revoked.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Explain cancellation or revocation",
    tooltip: `- Explain the circumstances surrounding the cancellation or revocation of your U.S. visa`,
    condition: (data: Record<string, string>) =>
      data["S06-Q005_EverIssuedUSVisa"] === "Yes" &&
      data["S06-Q014_VisaCancelledOrRevoked"] === "Yes",
  },

  // ------------------------------------------------------------
  // 4. VISA REFUSALS / DENIED ENTRY
  // ------------------------------------------------------------

  {
    key: "S06-Q016_VisaRefusalOrEntryDenial",
    pdfKey: "S06-Q016_VisaRefusalOrEntryDenial",
    label:
      "Have you ever been refused a U.S. visa, been refused admission to the United States, or withdrawn your application for admission at the port of entry?",
    originalLabel:
      "Have you ever been refused a U.S. Visa, or been refused admission to the United States, or withdrawn your application for admission at the port of entry?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if any of the following has happened:
  - Your U.S. visa application was refused.
  - You were refused admission to the United States.
  - You withdrew your application for admission at a U.S. port of entry.
- Select No only if none of these situations has ever happened`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q016_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q016_No" },
    ],
  },
  {
    key: "S06-Q017_VisaRefusalExplain",
    pdfKey: "S06-Q017_VisaRefusalExplain",
    label: "Please explain the circumstances of your U.S. visa refusal or refusal of admission.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Explain what happened",
    tooltip: `- Explain when and where the refusal or withdrawal happened
- Specify whether it involved a visa application or admission at a U.S. port of entry
- Include relevant circumstances and outcomes
- Provide accurate and complete information`,
    condition: (data: Record<string, string>) =>
      data["S06-Q016_VisaRefusalOrEntryDenial"] === "Yes",
  },

  // ------------------------------------------------------------
  // 5. U.S. LEGAL PERMANENT RESIDENCE
  // ------------------------------------------------------------

  {
    key: "S06-Q018_USLegalPermanentResident",
    pdfKey: "S06-Q018_USLegalPermanentResident",
    label: "Are you or have you ever been a U.S. legal permanent resident?",
    originalLabel: "Are you or have you ever been a U.S. legal permanent resident?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if you currently hold or previously held U.S. lawful permanent resident status (Green Card)
- Select No if you have never been a U.S. legal permanent resident`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q018_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q018_No" },
    ],
  },
  {
    key: "S06-Q019_USPermanentResidentExplain",
    pdfKey: "S06-Q019_USPermanentResidentExplain",
    label: "Please explain your U.S. legal permanent resident status.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Explain your permanent resident status",
    tooltip: `- Explain when you became a U.S. legal permanent resident
- If you are no longer a permanent resident, explain when and how your status ended
- Provide relevant details about your immigration history`,
    condition: (data: Record<string, string>) =>
      data["S06-Q018_USLegalPermanentResident"] === "Yes",
  },

  // ------------------------------------------------------------
  // 6. IMMIGRANT PETITION HISTORY
  // ------------------------------------------------------------

  {
    key: "S06-Q020_ImmigrantPetitionFiled",
    pdfKey: "S06-Q020_ImmigrantPetitionFiled",
    label:
      "Has anyone ever filed an immigrant petition on your behalf with the United States Citizenship and Immigration Services?",
    originalLabel:
      "Has anyone ever filed an immigrant petition on your behalf with the United States Citizenship and Immigration Services?",
    type: "radio",
    section: "SECTION 5: Previous U.S. Travel Information",
    tooltip: `- Select Yes if someone has ever filed an immigrant petition for you with USCIS
- This includes petitions filed by family members or employers
- Select No if nobody has ever filed an immigrant petition on your behalf
- A petition does not need to have been approved for you to answer Yes`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S06-Q020_Yes" },
      { label: "No", value: "No", pdfKey: "S06-Q020_No" },
    ],
  },
  {
    key: "S06-Q021_ImmigrantPetitionExplain",
    pdfKey: "S06-Q021_ImmigrantPetitionExplain",
    label: "Please explain the immigrant petition filed on your behalf.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 5: Previous U.S. Travel Information",
    placeholder: "Explain the immigrant petition",
    tooltip: `- Explain who filed the petition on your behalf
- Include the petition type, if known (for example, Form I-130 or Form I-140)
- Provide the approximate filing date and outcome, if known
- Mention whether the petition is pending, approved, denied, or withdrawn`,
    condition: (data: Record<string, string>) => data["S06-Q020_ImmigrantPetitionFiled"] === "Yes",
  },

  // ------------------------------------------------------------
  // 6. HOME ADDRESS
  // ------------------------------------------------------------

  {
    key: "S06-Q022_HomeStreetAddress1",
    pdfKey: "S06-Q022_HomeStreetAddress1",
    label: "What is your current home street address?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "House number, street name",
    tooltip: `- Enter your current residential street address
- Include your house, apartment, building, or street number
- Use the address where you currently live
- Do not enter a P.O. Box as your residential address`,
  },
  {
    key: "S06-Q023_HomeStreetAddress2",
    pdfKey: "S06-Q023_HomeStreetAddress2",
    label: "Do you have any additional home address details? (Apartment, suite, unit, etc.)",
    originalLabel: "Street Address (Line 2) *Optional",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Apartment, suite, unit, floor, etc.",
    tooltip: `- This field is optional
- Enter apartment, suite, unit, floor, or other additional address details
- Leave blank if you do not have additional address details`,
  },
  {
    key: "S06-Q024_HomeCity",
    pdfKey: "S06-Q024_HomeCity",
    label: "In which city or town do you currently live?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter your city",
    tooltip: `- Enter the city or town where you currently live
- Use the official city name
- Do not enter your birthplace unless it is also your current residence`,
  },
  {
    key: "S06-Q025_HomeStateProvince",
    pdfKey: "S06-Q025_HomeStateProvince",
    label: "What is your state or province of residence?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter state or province",
    tooltip: `- Enter the state, province, or administrative region where you live
- Use the official name of your region
- If this information does not apply to your address, select Does Not Apply`,
  },
  {
    key: "S06-Q025_HomeStateProvince_NotApplicable",
    pdfKey: "S06-Q025_HomeStateProvince_NotApplicable",
    label: "Does your state or province of residence not apply?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
    condition: (data: Record<string, string>) => !data["S06-Q025_HomeStateProvince"]?.trim(),
  },
  {
    key: "S06-Q026_HomePostalCode",
    pdfKey: "S06-Q026_HomePostalCode",
    label: "What is your home postal code or ZIP code?",
    originalLabel: "Postal Zone/ZIP Code",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter postal or ZIP code",
    tooltip: `- Enter the postal or ZIP code for your residential address
- Use the code assigned to your specific area
- If your location does not use postal codes, select Does Not Apply`,
  },
  {
    key: "S06-Q026_HomePostalCode_NotApplicable",
    pdfKey: "S06-Q026_HomePostalCode_NotApplicable",
    label: "Does a postal or ZIP code not apply to your home address?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
    condition: (data: Record<string, string>) => !data["S06-Q026_HomePostalCode"]?.trim(),
  },
  {
    key: "S06-Q027_HomeCountry",
    pdfKey: "S06-Q027_HomeCountry",
    label: "In which country or region do you currently live?",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 6: Address and Phone",
    placeholder: "Select your country",
    tooltip: `- Select the country where your current home address is located
- This should match the address you entered above
- Do not automatically select your country of nationality unless you currently live there`,
  },

  // ------------------------------------------------------------
  // MAILING ADDRESS
  // ------------------------------------------------------------

  {
    key: "S03-Q007_SameMailingAddress",
    pdfKey: "S03-Q007_SameMailingAddress",
    label: "Is your mailing address the same as your home address?",
    originalLabel: "Is your Mailing Address the same as your Home Address?",
    type: "radio",
    section: "SECTION 6: Address and Phone",
    tooltip: `- Select Yes if you receive mail at your current home address
- Select No if you receive mail at a different address
- If you select No, provide your complete mailing address below`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S03-Q007_Yes" },
      { label: "No", value: "No", pdfKey: "S03-Q007_No" },
    ],
  },
  {
    key: "S03-Q008_MailingStreetAddress1",
    pdfKey: "S03-Q008_MailingStreetAddress1",
    label: "What is your mailing street address?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "House number, street name",
    tooltip: `- Enter the street address where you receive mail
- This should be different from your home address if you selected No above`,
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q009_MailingStreetAddress2",
    pdfKey: "S03-Q009_MailingStreetAddress2",
    label: "Do you have any additional mailing address details? (Apartment, suite, unit, etc.)",
    originalLabel: "Street Address (Line 2) *Optional",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Apartment, suite, unit, floor, etc.",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q010_MailingCity",
    pdfKey: "S03-Q010_MailingCity",
    label: "In which city or town is your mailing address?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter city",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q011_MailingStateProvince",
    pdfKey: "S03-Q011_MailingStateProvince",
    label: "What is the state or province of your mailing address?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter state or province",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q011_MailingStateProvince_NotApplicable",
    pdfKey: "S03-Q011_MailingStateProvince_NotApplicable",
    label: "Does the state or province of your mailing address not apply?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q012_MailingPostalCode",
    pdfKey: "S03-Q012_MailingPostalCode",
    label: "What is the postal or ZIP code of your mailing address?",
    originalLabel: "Postal Zone/ZIP Code",
    type: "text",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter postal or ZIP code",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q012_MailingPostalCode_NotApplicable",
    pdfKey: "S03-Q012_MailingPostalCode_NotApplicable",
    label: "Does a postal or ZIP code not apply to your mailing address?",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },
  {
    key: "S03-Q013_MailingCountry",
    pdfKey: "S03-Q013_MailingCountry",
    label: "In which country or region is your mailing address?",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 6: Address and Phone",
    placeholder: "Select country",
    condition: (data: Record<string, string>) => data["S03-Q007_SameMailingAddress"] === "No",
  },

  // ------------------------------------------------------------
  // PHONE NUMBERS
  // ------------------------------------------------------------

  {
    key: "S03-Q014_PrimaryPhone",
    pdfKey: "S03-Q014_PrimaryPhone",
    label: "What is your primary phone number?",
    originalLabel: "Primary Phone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter primary phone number",
    tooltip: `- You must provide a primary phone number
- Enter the phone number where you are most likely to be reached
- This can be your mobile/cellular number or landline
- Include the country code when entering your number`,
  },
  {
    key: "S03-Q015_SecondaryPhone",
    pdfKey: "S03-Q015_SecondaryPhone",
    label: "What is your secondary phone number? (If applicable)",
    originalLabel: "Secondary Phone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter secondary phone number",
    tooltip: `- Enter another phone number where you can be reached
- This can be an additional mobile number or landline
- If you do not have another phone number, select Does Not Apply`,
  },
  {
    key: "S03-Q015_SecondaryPhone_NotApplicable",
    pdfKey: "S03-Q015_SecondaryPhone_NotApplicable",
    label: "I do not have a secondary phone number.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
  },
  {
    key: "S03-Q016_WorkPhone",
    pdfKey: "S03-Q016_WorkPhone",
    label: "What is your work phone number? (If applicable)",
    originalLabel: "Work Phone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 6: Address and Phone",
    placeholder: "Enter work phone number",
    tooltip: `- Enter the phone number where you can be reached at work
- This may be an office landline or your official work mobile number
- If you do not have a work phone number, select Does Not Apply`,
  },
  {
    key: "S03-Q016_WorkPhone_NotApplicable",
    pdfKey: "S03-Q016_WorkPhone_NotApplicable",
    label: "I do not have a work phone number.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 6: Address and Phone",
  },

  // ------------------------------------------------------------
  // ADDITIONAL PHONE NUMBERS
  // ------------------------------------------------------------

  {
    key: "S03-Q017_HasAdditionalPhoneNumbers",
    pdfKey: "S03-Q017_HasAdditionalPhoneNumbers",
    label: "Have you used any other phone numbers in the last five years?",
    originalLabel: "Have you used any other phone numbers in the last five years?",
    type: "radio",
    section: "SECTION 6: Address and Phone",
    tooltip: `- Include phone numbers you have used during the last five years
- Include old mobile numbers, landlines, and other phone numbers
- Do not include numbers you have never used
- Select No if you have not used any other phone numbers`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S03-Q017_Yes" },
      { label: "No", value: "No", pdfKey: "S03-Q017_No" },
    ],
  },
  {
    key: "S03-AdditionalPhoneNumbers_count",
    pdfKey: "",
    label: "How many additional phone numbers have you used in the last five years?",
    type: "text",
    section: "SECTION 6: Address and Phone",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S03-Q017_HasAdditionalPhoneNumbers"] === "Yes",
  },
  ...generateAdditionalPhoneNumbersFields(1, 5),

  // ------------------------------------------------------------
  // EMAIL ADDRESS
  // ------------------------------------------------------------

  {
    key: "S03-Q019_EmailAddress",
    pdfKey: "S03-Q019_EmailAddress",
    label: "What is your email address?",
    originalLabel: "Email Address",
    type: "text",
    inputMode: "email",
    section: "SECTION 6: Address and Phone",
    placeholder: "example@email.com",
    tooltip: `- You must provide an email address
- Enter an email address that you can access regularly
- The U.S. Embassy or Consulate may use this email address for correspondence
- Make sure the email address is spelled correctly`,
  },

  // ------------------------------------------------------------
  // ADDITIONAL EMAIL ADDRESSES
  // ------------------------------------------------------------

  {
    key: "S03-Q020_HasAdditionalEmailAddresses",
    pdfKey: "S03-Q020_HasAdditionalEmailAddresses",
    label: "Have you used any other email addresses in the last five years?",
    originalLabel: "Have you used any other email addresses in the last five years?",
    type: "radio",
    section: "SECTION 6: Address and Phone",
    tooltip: `- Include other personal email addresses you have used during the last five years
- You do not need to list accounts designed to be used by multiple users within a business or other organization
- Select No if you have not used another email address`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S03-Q020_Yes" },
      { label: "No", value: "No", pdfKey: "S03-Q020_No" },
    ],
  },
  {
    key: "S03-AdditionalEmailAddresses_count",
    pdfKey: "",
    label: "How many additional email addresses have you used in the last five years?",
    type: "text",
    section: "SECTION 6: Address and Phone",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S03-Q020_HasAdditionalEmailAddresses"] === "Yes",
  },
  ...generateAdditionalEmailAddressesFields(1, 5),

  // ------------------------------------------------------------
  // SOCIAL MEDIA INFORMATION
  // ------------------------------------------------------------

  {
    key: "S03-Q022_HasSocialMediaPresence",
    pdfKey: "S03-Q022_HasSocialMediaPresence",
    label:
      "Do you wish to provide information about your presence on any other websites or applications you have used within the last five years to create or share content (photos, videos, status updates, etc.)?",
    originalLabel:
      "Do you wish to provide information about your presence on any other websites or applications you have used within the last five years to create or share content (photos, videos, status updates, etc.)?",
    type: "radio",
    section: "SECTION 6: Address and Phone",
    tooltip: `- Include social media platforms and websites where you have created or shared content during the last five years
- Examples include Facebook, Instagram, YouTube, LinkedIn, and Twitter
- You are asked for platform names and usernames/identifiers, NOT passwords
- Private person-to-person messaging services such as WhatsApp are not included in this question
- Select Yes if you wish to provide your social media information`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S03-Q022_Yes" },
      { label: "No", value: "No", pdfKey: "S03-Q022_No" },
    ],
  },
  {
    key: "S03-SocialMedia_count",
    pdfKey: "",
    label: "How many social media platforms or websites have you used in the last five years?",
    type: "text",
    section: "SECTION 6: Address and Phone",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) => data["S03-Q022_HasSocialMediaPresence"] === "Yes",
  },
  ...generateSocialMediaFields(1, 9),

  // ============================================================
  // SECTION 4: PASSPORT INFORMATION
  // ============================================================

  // ------------------------------------------------------------
  // PASSPORT / TRAVEL DOCUMENT TYPE
  // ------------------------------------------------------------

  {
    key: "S04-Q001_PassportType",
    pdfKey: "S04-Q001_PassportType",
    label: "What type of passport or travel document will you use to travel to the United States?",
    originalLabel: "Passport/Travel Document Type",
    type: "dropdown",
    section: "SECTION 7: Passport Information",
    placeholder: "Select passport type",
    tooltip: `- Select the type of passport or travel document you will use for your U.S. trip
- Select REGULAR for an ordinary personal passport
- Select OFFICIAL or DIPLOMATIC only if your document has that status
- Select OTHER if your travel document does not fit the listed categories`,
    options: [
      { label: "Regular", value: "REGULAR", pdfKey: "S04-Q001_REGULAR" },
      { label: "Official", value: "OFFICIAL", pdfKey: "S04-Q001_OFFICIAL" },
      { label: "Diplomatic", value: "DIPLOMATIC", pdfKey: "S04-Q001_DIPLOMATIC" },
      { label: "Other", value: "OTHER", pdfKey: "S04-Q001_OTHER" },
    ],
  },
  {
    key: "S04-Q002_PassportTypeExplain",
    pdfKey: "S04-Q002_PassportTypeExplain",
    label: "Please explain what type of travel document you are using.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 7: Passport Information",
    placeholder: "Explain your travel document type",
    tooltip: `- Explain the type of passport or travel document you are using
- Provide details that help identify the document
- Complete this field if you selected OTHER as your document type`,
    condition: (data: Record<string, string>) => data["S04-Q001_PassportType"] === "OTHER",
  },

  // ------------------------------------------------------------
  // PASSPORT NUMBER
  // ------------------------------------------------------------

  {
    key: "S04-Q003_PassportNumber",
    pdfKey: "S04-Q003_PassportNumber",
    label: "What is your current passport or travel document number?",
    originalLabel: "Passport/Travel Document Number",
    type: "text",
    section: "SECTION 7: Passport Information",
    placeholder: "Enter passport number",
    tooltip: `- Enter the number of the passport or travel document you will use to travel to the United States
- Use your current valid passport, not a previous or expired passport
- Enter the number exactly as printed on your document
- Double-check letters and numbers before continuing`,
  },

  // ------------------------------------------------------------
  // PASSPORT BOOK NUMBER
  // ------------------------------------------------------------

  {
    key: "S04-Q004_PassportBookNumber",
    pdfKey: "S04-Q004_PassportBookNumber",
    label: "What is your passport book number (inventory control number)?",
    originalLabel: "Passport Book Number",
    type: "text",
    section: "SECTION 7: Passport Information",
    placeholder: "Enter passport book number",
    tooltip: `- Enter your passport book number if your passport contains one
- This is also called the inventory control number
- It is different from your regular passport number
- Check your passport or contact your issuing authority if you are unsure whether it has a passport book number
- If your passport does not have one, select Does Not Apply`,
  },
  {
    key: "S04-Q004_PassportBookNumber_NotApplicable",
    pdfKey: "S04-Q004_PassportBookNumber_NotApplicable",
    label: "My passport does not have a passport book number.",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 7: Passport Information",
    tooltip: `- Select this if your passport does not contain a separate passport book number
- Do not use your regular passport number as a substitute`,
  },

  // ------------------------------------------------------------
  // ISSUING COUNTRY / AUTHORITY
  // ------------------------------------------------------------

  {
    key: "S04-Q005_PassportIssuingAuthority",
    pdfKey: "S04-Q005_PassportIssuingAuthority",
    label: "Which country or authority issued your passport or travel document?",
    originalLabel: "Country/Authority that Issued Passport/Travel Document",
    type: "dropdown",
    section: "SECTION 7: Passport Information",
    placeholder: "Select issuing country or authority",
    tooltip: `- Select the country or authority that issued your passport
- This is generally the country of your nationality
- Do not select the country where you currently live simply because you applied for your passport there`,
  },

  // ------------------------------------------------------------
  // PLACE WHERE PASSPORT WAS ISSUED
  // ------------------------------------------------------------

  {
    key: "S04-Q006_PassportIssueCity",
    pdfKey: "S04-Q006_PassportIssueCity",
    label: "In which city was your passport or travel document issued?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 7: Passport Information",
    placeholder: "Enter city of issue",
    tooltip: `- Enter the city where your passport or travel document was issued
- Use the place of issue shown on your passport, if available
- If the passport does not clearly show the city, use the city where you applied for or received your passport`,
  },
  {
    key: "S04-Q007_PassportIssueStateProvince",
    pdfKey: "S04-Q007_PassportIssueStateProvince",
    label: "What state or province is shown as the place of issue on your passport?",
    originalLabel: "State/Province *If shown on passport",
    type: "text",
    section: "SECTION 7: Passport Information",
    placeholder: "Enter state or province",
    tooltip: `- Enter the state or province only if it is shown on your passport
- Leave blank if your passport does not display this information
- Do not guess or enter a state or province that is not shown on your document`,
  },
  {
    key: "S04-Q008_PassportIssueCountry",
    pdfKey: "S04-Q008_PassportIssueCountry",
    label: "In which country or region was your passport physically issued?",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 7: Passport Information",
    placeholder: "Select country of issue",
    tooltip: `- Select the country where your passport was physically issued
- This may be different from the country that issued the passport
- For example, a Pakistani passport issued at a Pakistani consulate in the United States would have Pakistan as the issuing authority and United States as the place-of-issue country`,
  },

  // ------------------------------------------------------------
  // PASSPORT ISSUANCE DATE
  // ------------------------------------------------------------

  {
    key: "S04-Q009_PassportIssuanceDate",
    pdfKey: "S04-Q009_PassportIssuanceDate",
    label: "When was your passport or travel document issued?",
    originalLabel: "Issuance Date",
    type: "date",
    section: "SECTION 7: Passport Information",
    tooltip: `- Enter the date your current passport or travel document was issued
- Use the date printed on your passport
- DS-160 displays the date in DD-MMM-YYYY format
- Make sure you do not enter the expiration date by mistake`,
  },

  // ------------------------------------------------------------
  // PASSPORT EXPIRATION DATE
  // ------------------------------------------------------------

  {
    key: "S04-Q010_PassportExpirationDate",
    pdfKey: "S04-Q010_PassportExpirationDate",
    label: "When does your passport or travel document expire?",
    originalLabel: "Expiration Date",
    type: "date",
    section: "SECTION 7: Passport Information",
    tooltip: `- Enter the expiration date printed on your current passport
- Use the date shown on your passport
- DS-160 displays the date in DD-MMM-YYYY format
- Check that your passport will remain valid for your intended travel`,
  },
  {
    key: "S04-Q010_PassportNoExpiration",
    pdfKey: "S04-Q010_PassportNoExpiration",
    label: "Does your passport or travel document have no expiration date?",
    originalLabel: "No Expiration",
    type: "checkbox",
    section: "SECTION 7: Passport Information",
    tooltip: `- Select this only if your travel document genuinely has no expiration date
- Do not select this simply because you do not know the expiration date`,
  },

  // ------------------------------------------------------------
  // LOST OR STOLEN PASSPORT HISTORY
  // ------------------------------------------------------------

  {
    key: "S04-Q011_HasLostOrStolenPassport",
    pdfKey: "S04-Q011_HasLostOrStolenPassport",
    label: "Have you ever lost a passport or had one stolen?",
    originalLabel: "Have you ever lost a passport or had one stolen?",
    type: "radio",
    section: "SECTION 7: Passport Information",
    tooltip: `- Select Yes if you have ever lost a passport or had one stolen
- Include passports issued by any country
- Select No only if you have never experienced a lost or stolen passport`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S04-Q011_Yes" },
      { label: "No", value: "No", pdfKey: "S04-Q011_No" },
    ],
  },
  {
    key: "S04-LostPassports_count",
    pdfKey: "",
    label: "How many passports have you lost or had stolen?",
    type: "text",
    section: "SECTION 7: Passport Information",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) => data["S04-Q011_HasLostOrStolenPassport"] === "Yes",
  },
  ...generateLostPassportsFields(1, 5),

  // ============================================================
  // SECTION 8: U.S. POINT OF CONTACT INFORMATION
  // ============================================================

  // ------------------------------------------------------------
  // 1. CONTACT PERSON
  // ------------------------------------------------------------

  {
    key: "S07-Q001_ContactSurname",
    pdfKey: "S07-Q001_ContactSurname",
    label: "What is the last name of your contact person in the United States?",
    originalLabel: "Surnames",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter contact's last name",
    tooltip: `- Enter the surname of the person you know or plan to visit in the United States
- Use the spelling of their name as they normally use it
- If you do not know a contact person, select Do Not Know`,
    condition: (data: Record<string, string>) =>
      data["S07-Q003_ContactPersonUnknown"] !== "Yes" &&
      data["S07-Q003_ContactPersonUnknown"] !== "true",
  },
  {
    key: "S07-Q002_ContactGivenNames",
    pdfKey: "S07-Q002_ContactGivenNames",
    label: "What are the given names of your contact person in the United States?",
    originalLabel: "Given Names",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter contact's given names",
    tooltip: `- Enter the first and middle names, if applicable, of your U.S. contact person
- Do Not Know can be selected if you do not know the person's identity`,
    condition: (data: Record<string, string>) =>
      data["S07-Q003_ContactPersonUnknown"] !== "Yes" &&
      data["S07-Q003_ContactPersonUnknown"] !== "true",
  },
  {
    key: "S07-Q003_ContactPersonUnknown",
    pdfKey: "S07-Q003_ContactPersonUnknown",
    label: "I do not know my U.S. contact person's name.",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 8: U.S. Point of Contact Information",
    tooltip: `- Select this if you do not personally know an individual in the United States who can serve as your contact
- You can still provide an organization name, such as a hotel, company, or school
- Do not invent a contact person's name`,
  },

  // ------------------------------------------------------------
  // 2. ORGANIZATION NAME
  // ------------------------------------------------------------

  {
    key: "S07-Q004_OrganizationName",
    pdfKey: "S07-Q004_OrganizationName",
    label: "What is the name of the organization you are visiting in the United States?",
    originalLabel: "Organization Name",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter organization name",
    tooltip: `- Enter the name of the company, school, hotel, or organization you plan to visit
- If you do not know the organization name, select Do Not Know
- You may provide an organization even if you have also entered an individual contact person`,
    condition: (data: Record<string, string>) =>
      data["S07-Q005_OrganizationUnknown"] !== "Yes" &&
      data["S07-Q005_OrganizationUnknown"] !== "true",
  },
  {
    key: "S07-Q005_OrganizationUnknown",
    pdfKey: "S07-Q005_OrganizationUnknown",
    label: "I do not know the organization name.",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 8: U.S. Point of Contact Information",
    tooltip: `- Select this if you do not know the name of an organization to provide
- This is separate from the Do Not Know option for the contact person`,
  },

  // ------------------------------------------------------------
  // 3. RELATIONSHIP TO YOU
  // ------------------------------------------------------------

  {
    key: "S07-Q006_ContactRelationship",
    pdfKey: "S07-Q006_ContactRelationship",
    label: "What is your relationship to your U.S. contact person?",
    originalLabel: "Relationship to You",
    type: "dropdown",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Select relationship",
    tooltip: `- Select the relationship that best describes your connection with your U.S. contact
- Choose U.S. PETITIONER if the person is your U.S. immigration petitioner
- Select OTHER if none of the available options accurately describes your relationship`,
    options: [
      { label: "RELATIVE", value: "RELATIVE", pdfKey: "S07-Q006_RELATIVE" },
      { label: "SPOUSE", value: "SPOUSE", pdfKey: "S07-Q006_SPOUSE" },
      { label: "FRIEND", value: "FRIEND", pdfKey: "S07-Q006_FRIEND" },
      {
        label: "BUSINESS ASSOCIATE",
        value: "BUSINESS ASSOCIATE",
        pdfKey: "S07-Q006_BUSINESS_ASSOCIATE",
      },
      { label: "EMPLOYER", value: "EMPLOYER", pdfKey: "S07-Q006_EMPLOYER" },
      {
        label: "SCHOOL OFFICIAL",
        value: "SCHOOL OFFICIAL",
        pdfKey: "S07-Q006_SCHOOL_OFFICIAL",
      },
      {
        label: "U.S. PETITIONER",
        value: "U.S. PETITIONER",
        pdfKey: "S07-Q006_US_PETITIONER",
      },
      { label: "OTHER", value: "OTHER", pdfKey: "S07-Q006_OTHER" },
    ],
  },

  // ------------------------------------------------------------
  // 4. ADDRESS AND PHONE NUMBER OF POINT OF CONTACT
  // ------------------------------------------------------------

  {
    key: "S07-Q007_ContactStreetAddress1",
    pdfKey: "S07-Q007_ContactStreetAddress1",
    label: "What is the street address of your U.S. contact?",
    originalLabel: "U.S. Street Address (Line 1)",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter street address",
    tooltip: `- Enter the primary street address of your U.S. contact or organization
- Include the house or building number and street name
- Use the actual U.S. address`,
  },
  {
    key: "S07-Q008_ContactStreetAddress2",
    pdfKey: "S07-Q008_ContactStreetAddress2",
    label: "Do you have any additional address details? (Optional)",
    originalLabel: "U.S. Street Address (Line 2) (Optional)",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Apartment, suite, unit, building, etc.",
    tooltip: `- Enter additional address information if needed
- Include apartment, suite, floor, or unit number
- This field is optional`,
  },
  {
    key: "S07-Q009_ContactCity",
    pdfKey: "S07-Q009_ContactCity",
    label: "In which city is your U.S. contact located?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter city",
    tooltip: `- Enter the city where your U.S. contact or organization is located
- Use the official city name`,
  },
  {
    key: "S07-Q010_ContactState",
    pdfKey: "S07-Q010_ContactState",
    label: "In which U.S. state is your contact located?",
    originalLabel: "State",
    type: "dropdown",
    isState: true,
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Select state",
    tooltip: "Select the U.S. state where your contact's address is located.",
  },
  {
    key: "S07-Q011_ContactZipCode",
    pdfKey: "S07-Q011_ContactZipCode",
    label: "What is the ZIP Code of your U.S. contact's address?",
    originalLabel: "ZIP Code (if known)",
    type: "text",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "e.g., 55555 or 55555-5555",
    tooltip: `- Enter the ZIP Code of your U.S. contact's address
- You may enter a five-digit ZIP Code or a nine-digit ZIP+4 code
- Provide your best available information`,
  },
  {
    key: "S07-Q012_ContactPhone",
    pdfKey: "S07-Q012_ContactPhone",
    label: "What is the telephone number of your U.S. contact?",
    originalLabel: "Phone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter U.S. phone number",
    tooltip: `- Enter the telephone number of your U.S. contact or organization
- Include the area code
- Double-check the number before continuing`,
  },
  {
    key: "S07-Q013_ContactEmail",
    pdfKey: "S07-Q013_ContactEmail",
    label: "What is the email address of your U.S. contact?",
    originalLabel: "Email Address",
    type: "text",
    inputMode: "email",
    section: "SECTION 8: U.S. Point of Contact Information",
    placeholder: "Enter email address",
    tooltip: `- Enter the email address of your U.S. contact or organization
- Make sure the email address is accurate
- If no email address is available, select Does Not Apply`,
  },
  {
    key: "S07-Q014_ContactEmailNotApplicable",
    pdfKey: "S07-Q014_ContactEmailNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 8: U.S. Point of Contact Information",
    tooltip:
      "Select this option if your U.S. contact or organization does not have an email address.",
    condition: (data: Record<string, string>) =>
      !data["S07-Q013_ContactEmail"]?.trim(),
  },

  // ============================================================
  // SECTION 9: FAMILY INFORMATION - RELATIVES
  // ============================================================

  // ------------------------------------------------------------
  // 1. FATHER'S INFORMATION
  // ------------------------------------------------------------

  {
    key: "S08-Q001_FatherSurname",
    pdfKey: "S08-Q001_FatherSurname",
    label: "What is your father's last name?",
    originalLabel: "Surnames",
    type: "text",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Father's last name",
    tooltip:
      "Enter your biological father's surname. If you are adopted, provide your adoptive father's information. Select Do Not Know if you do not know his surname.",
  },
  {
    key: "S08-Q002_FatherSurnameUnknown",
    pdfKey: "S08-Q002_FatherSurnameUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q001_FatherSurname"]?.trim(),
  },
  {
    key: "S08-Q003_FatherGivenNames",
    pdfKey: "S08-Q003_FatherGivenNames",
    label: "What are your father's given names?",
    originalLabel: "Given Names",
    type: "text",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Father's given names",
    tooltip: "Enter your father's first and middle names, if applicable.",
  },
  {
    key: "S08-Q004_FatherGivenNamesUnknown",
    pdfKey: "S08-Q004_FatherGivenNamesUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q003_FatherGivenNames"]?.trim(),
  },
  {
    key: "S08-Q005_FatherDOB",
    pdfKey: "S08-Q005_FatherDOB",
    label: "What is your father's date of birth?",
    originalLabel: "Date of Birth",
    type: "date",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "DD-MMM-YYYY",
    tooltip:
      "Enter your father's date of birth. Select Do Not Know if you do not know his exact date of birth.",
  },
  {
    key: "S08-Q006_FatherDOBUnknown",
    pdfKey: "S08-Q006_FatherDOBUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q005_FatherDOB"]?.trim(),
  },
  {
    key: "S08-Q007_FatherLiving",
    pdfKey: "S08-Q007_FatherLiving",
    label: "Is your father still living?",
    originalLabel: "Is your father still living?",
    type: "radio",
    section: "SECTION 9: Family Information - Relatives",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q007_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q007_No" },
    ],
  },
  {
    key: "S08-Q008_FatherDeathYear",
    pdfKey: "S08-Q008_FatherDeathYear",
    label: "In which year did your father pass away?",
    originalLabel: "Year of Death",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 4,
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "YYYY",
    tooltip: "Enter the year your father passed away.",
    condition: (data: Record<string, string>) => data["S08-Q007_FatherLiving"] === "No",
  },
  {
    key: "S08-Q009_FatherInUS",
    pdfKey: "S08-Q009_FatherInUS",
    label: "Is your father currently in the United States?",
    originalLabel: "Is your father in the U.S.?",
    type: "radio",
    section: "SECTION 9: Family Information - Relatives",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q009_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q009_No" },
    ],
    condition: (data: Record<string, string>) => data["S08-Q007_FatherLiving"] === "Yes",
  },
  {
    key: "S08-Q010_FatherStatus",
    pdfKey: "S08-Q010_FatherStatus",
    label: "What is your father's immigration status in the United States?",
    originalLabel: "Father's Status",
    type: "dropdown",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Select immigration status",
    options: [
      { label: "U.S. CITIZEN", value: "U.S. CITIZEN" },
      {
        label: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
        value: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
      },
      { label: "NONIMMIGRANT", value: "NONIMMIGRANT" },
      { label: "OTHER/I DON'T KNOW", value: "OTHER/I DON'T KNOW" },
    ],
    condition: (data: Record<string, string>) =>
      data["S08-Q007_FatherLiving"] === "Yes" && data["S08-Q009_FatherInUS"] === "Yes",
  },

  // ------------------------------------------------------------
  // 2. MOTHER'S INFORMATION
  // ------------------------------------------------------------

  {
    key: "S08-Q011_MotherSurname",
    pdfKey: "S08-Q011_MotherSurname",
    label: "What is your mother's last name?",
    originalLabel: "Surnames",
    type: "text",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Mother's last name",
    tooltip:
      "Enter your biological mother's surname. If you are adopted, provide your adoptive mother's information.",
  },
  {
    key: "S08-Q012_MotherSurnameUnknown",
    pdfKey: "S08-Q012_MotherSurnameUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q011_MotherSurname"]?.trim(),
  },
  {
    key: "S08-Q013_MotherGivenNames",
    pdfKey: "S08-Q013_MotherGivenNames",
    label: "What are your mother's given names?",
    originalLabel: "Given Names",
    type: "text",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Mother's given names",
    tooltip: "Enter your mother's first and middle names, if applicable.",
  },
  {
    key: "S08-Q014_MotherGivenNamesUnknown",
    pdfKey: "S08-Q014_MotherGivenNamesUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q013_MotherGivenNames"]?.trim(),
  },
  {
    key: "S08-Q015_MotherDOB",
    pdfKey: "S08-Q015_MotherDOB",
    label: "What is your mother's date of birth?",
    originalLabel: "Date of Birth",
    type: "date",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "DD-MMM-YYYY",
  },
  {
    key: "S08-Q016_MotherDOBUnknown",
    pdfKey: "S08-Q016_MotherDOBUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 9: Family Information - Relatives",
    condition: (data: Record<string, string>) => !data["S08-Q015_MotherDOB"]?.trim(),
  },
  {
    key: "S08-Q017_MotherLiving",
    pdfKey: "S08-Q017_MotherLiving",
    label: "Is your mother still living?",
    originalLabel: "Is your mother still living?",
    type: "radio",
    section: "SECTION 9: Family Information - Relatives",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q017_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q017_No" },
    ],
  },
  {
    key: "S08-Q018_MotherDeathYear",
    pdfKey: "S08-Q018_MotherDeathYear",
    label: "In which year did your mother pass away?",
    originalLabel: "Year of Death",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 4,
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "YYYY",
    condition: (data: Record<string, string>) => data["S08-Q017_MotherLiving"] === "No",
  },
  {
    key: "S08-Q019_MotherInUS",
    pdfKey: "S08-Q019_MotherInUS",
    label: "Is your mother currently in the United States?",
    originalLabel: "Is your mother in the U.S.?",
    type: "radio",
    section: "SECTION 9: Family Information - Relatives",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q019_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q019_No" },
    ],
    condition: (data: Record<string, string>) => data["S08-Q017_MotherLiving"] === "Yes",
  },
  {
    key: "S08-Q020_MotherStatus",
    pdfKey: "S08-Q020_MotherStatus",
    label: "What is your mother's immigration status in the United States?",
    originalLabel: "Mother's Status",
    type: "dropdown",
    section: "SECTION 9: Family Information - Relatives",
    placeholder: "Select immigration status",
    options: [
      { label: "U.S. CITIZEN", value: "U.S. CITIZEN" },
      {
        label: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
        value: "U.S. LEGAL PERMANENT RESIDENT (LPR)",
      },
      { label: "NONIMMIGRANT", value: "NONIMMIGRANT" },
      { label: "OTHER/I DON'T KNOW", value: "OTHER/I DON'T KNOW" },
    ],
    condition: (data: Record<string, string>) =>
      data["S08-Q017_MotherLiving"] === "Yes" && data["S08-Q019_MotherInUS"] === "Yes",
  },

  // ------------------------------------------------------------
  // 3. IMMEDIATE RELATIVES IN THE UNITED STATES
  // ------------------------------------------------------------

  {
    key: "S08-Q021_ImmediateRelativesInUS",
    pdfKey: "S08-Q021_ImmediateRelativesInUS",
    label: "Do you have any immediate relatives, not including parents, in the United States?",
    originalLabel:
      "Do you have any immediate relatives, not including parents, in the United States?",
    type: "radio",
    section: "SECTION 9: Family Information - Immediate Relatives",
    tooltip: `Immediate relatives for this question means:
- Fiancé or fiancée
- Spouse (husband or wife)
- Child (son or daughter)
- Sibling (brother or sister)

Select Yes if you have any of these relatives in the United States.`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q021_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q021_No" },
    ],
  },
  {
    key: "S08-ImmediateRelatives_count",
    pdfKey: "",
    label: "How many immediate relatives do you have in the United States?",
    type: "text",
    section: "SECTION 9: Family Information - Immediate Relatives",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    placeholder: "E.g. 1, 2, 3...",
    condition: (data: Record<string, string>) =>
      data["S08-Q021_ImmediateRelativesInUS"] === "Yes",
  },
  ...generateImmediateRelativesFields(1, 9),

  // ------------------------------------------------------------
  // 4. OTHER RELATIVES IN THE UNITED STATES
  // ------------------------------------------------------------

  {
    key: "S08-Q023_OtherRelativesInUS",
    pdfKey: "S08-Q023_OtherRelativesInUS",
    label: "Do you have any other relatives in the United States?",
    originalLabel: "Do you have any other relatives in the United States?",
    type: "radio",
    section: "SECTION 9: Family Information - Other Relatives",
    tooltip:
      "This question covers relatives other than your parents and the immediate relatives listed in the previous question, such as grandparents, aunts, uncles, cousins, or in-laws.",
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q023_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q023_No" },
    ],
  },

  // ============================================================
  // SECTION 10: FAMILY INFORMATION - SPOUSE
  // ============================================================

  // ------------------------------------------------------------
  // 1. SPOUSE'S FULL NAME
  // ------------------------------------------------------------

  {
    key: "S08-Q024_SpouseSurname",
    pdfKey: "S08-Q024_SpouseSurname",
    label: "What is your spouse's last name (including maiden name)?",
    originalLabel: "Spouse's Surnames",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Spouse's last name",
    tooltip: `- Enter your current spouse's surname
- Include your spouse's maiden name where applicable
- Enter the name even if your spouse will not travel with you`,
  },
  {
    key: "S08-Q025_SpouseGivenNames",
    pdfKey: "S08-Q025_SpouseGivenNames",
    label: "What are your spouse's given names?",
    originalLabel: "Spouse's Given Names",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Spouse's first and middle names",
    tooltip: "Enter your spouse's first and middle names, as applicable.",
  },
  {
    key: "S08-Q026_SpouseDOB",
    pdfKey: "S08-Q026_SpouseDOB",
    label: "What is your spouse's date of birth?",
    originalLabel: "Spouse's Date of Birth",
    type: "date",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "DD-MMM-YYYY",
    tooltip: "Enter your spouse's date of birth using the format shown in the form.",
  },
  {
    key: "S08-Q027_SpouseNationality",
    pdfKey: "S08-Q027_SpouseNationality",
    label: "What is your spouse's nationality?",
    originalLabel: "Spouse's Country/Region of Origin (Nationality)",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Enter nationality",
    tooltip: "Select your spouse's country or region of nationality.",
  },

  // ------------------------------------------------------------
  // 2. SPOUSE'S PLACE OF BIRTH
  // ------------------------------------------------------------

  {
    key: "S08-Q028_SpouseBirthCity",
    pdfKey: "S08-Q028_SpouseBirthCity",
    label: "In which city or town was your spouse born?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Enter city of birth",
    tooltip: "Enter the city or town where your spouse was born.",
  },
  {
    key: "S08-Q029_SpouseBirthCityUnknown",
    pdfKey: "S08-Q029_SpouseBirthCityUnknown",
    label: "Do Not Know",
    originalLabel: "Do Not Know",
    type: "checkbox",
    section: "SECTION 10: Family Information - Spouse",
    tooltip: "Select this if you do not know your spouse's city of birth.",
    condition: (data: Record<string, string>) => !data["S08-Q028_SpouseBirthCity"]?.trim(),
  },
  {
    key: "S08-Q030_SpouseBirthCountry",
    pdfKey: "S08-Q030_SpouseBirthCountry",
    label: "In which country or region was your spouse born?",
    originalLabel: "Country/Region",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Select country/region",
    tooltip: "Select the country or region where your spouse was born.",
  },

  // ------------------------------------------------------------
  // 3. SPOUSE'S ADDRESS
  // ------------------------------------------------------------

  {
    key: "S08-Q031_SpouseAddressType",
    pdfKey: "S08-Q031_SpouseAddressType",
    label: "Where does your spouse currently live?",
    originalLabel: "Spouse's Address",
    type: "dropdown",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Select spouse's address",
    tooltip: `- Select the option that best describes your spouse's current residential address
- If your spouse lives with you, select SAME AS HOME ADDRESS
- If your spouse lives at a different address, select OTHER (SPECIFY ADDRESS)`,
    options: [
      {
        label: "SAME AS HOME ADDRESS",
        value: "SAME AS HOME ADDRESS",
        pdfKey: "S08-Q031_SAME_AS_HOME_ADDRESS",
      },
      {
        label: "SAME AS MAILING ADDRESS",
        value: "SAME AS MAILING ADDRESS",
        pdfKey: "S08-Q031_SAME_AS_MAILING_ADDRESS",
      },
      {
        label: "SAME AS U.S. CONTACT ADDRESS",
        value: "SAME AS U.S. CONTACT ADDRESS",
        pdfKey: "S08-Q031_SAME_AS_US_CONTACT_ADDRESS",
      },
      {
        label: "DO NOT KNOW",
        value: "DO NOT KNOW",
        pdfKey: "S08-Q031_DO_NOT_KNOW",
      },
      {
        label: "OTHER (SPECIFY ADDRESS)",
        value: "OTHER (SPECIFY ADDRESS)",
        pdfKey: "S08-Q031_OTHER",
      },
    ],
  },

  // ------------------------------------------------------------
  // 4. SPOUSE'S ADDRESS - ADDITIONAL DETAILS
  // Display only when OTHER (SPECIFY ADDRESS) is selected.
  // ------------------------------------------------------------

  {
    key: "S08-Q032_SpouseStreetAddress1",
    pdfKey: "S08-Q032_SpouseStreetAddress1",
    label: "What is your spouse's street address?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Street address",
    tooltip: `- Enter your spouse's residential street address
- Include house or building number and street name
- P.O. Box numbers are not allowed`,
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },
  {
    key: "S08-Q033_SpouseStreetAddress2",
    pdfKey: "S08-Q033_SpouseStreetAddress2",
    label: "Does your spouse's address have additional details? (Optional)",
    originalLabel: "Street Address (Line 2)",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Apartment, suite, unit, building, etc.",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },
  {
    key: "S08-Q034_SpouseCity",
    pdfKey: "S08-Q034_SpouseCity",
    label: "In which city does your spouse live?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Enter city",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },
  {
    key: "S08-Q035_SpouseStateProvince",
    pdfKey: "S08-Q035_SpouseStateProvince",
    label: "In which state or province does your spouse live?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Enter state or province",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },
  {
    key: "S08-Q036_SpouseStateNotApplicable",
    pdfKey: "S08-Q036_SpouseStateNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 10: Family Information - Spouse",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)" &&
      !data["S08-Q035_SpouseStateProvince"]?.trim(),
  },
  {
    key: "S08-Q037_SpousePostalCode",
    pdfKey: "S08-Q037_SpousePostalCode",
    label: "What is the postal code or ZIP Code of your spouse's address?",
    originalLabel: "Postal Zone/ZIP Code",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Enter postal code",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },
  {
    key: "S08-Q038_SpousePostalCodeNotApplicable",
    pdfKey: "S08-Q038_SpousePostalCodeNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 10: Family Information - Spouse",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)" &&
      !data["S08-Q037_SpousePostalCode"]?.trim(),
  },
  {
    key: "S08-Q039_SpouseAddressCountry",
    pdfKey: "S08-Q039_SpouseAddressCountry",
    label: "In which country or region does your spouse live?",
    originalLabel: "Country/Region",
    type: "text",
    section: "SECTION 10: Family Information - Spouse",
    placeholder: "Select country/region",
    condition: (data: Record<string, string>) =>
      data["S08-Q031_SpouseAddressType"] === "OTHER (SPECIFY ADDRESS)",
  },

  // ============================================================
  // SECTION 11: FAMILY INFORMATION - FIANCÉ / FIANCÉE
  // ============================================================

  // ------------------------------------------------------------
  // 1. FIANCÉ / FIANCÉE FULL NAME
  // ------------------------------------------------------------

  {
    key: "S08-Q040_FianceSurname",
    pdfKey: "S08-Q040_FianceSurname",
    label: "What is your fiancé(e)'s last name (including maiden name)?",
    originalLabel: "Fiancé/Fiancée's Surnames",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Fiancé(e)'s last name",
    tooltip: `- Enter your fiancé(e)'s surname
- Include maiden name where applicable
- Use the spelling shown on their official documents`,
  },
  {
    key: "S08-Q041_FianceGivenNames",
    pdfKey: "S08-Q041_FianceGivenNames",
    label: "What are your fiancé(e)'s given names?",
    originalLabel: "Fiancé/Fiancée's Given Names",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Fiancé(e)'s first and middle names",
    tooltip: "Enter your fiancé(e)'s first and middle names, if applicable.",
  },
  {
    key: "S08-Q042_FianceDOB",
    pdfKey: "S08-Q042_FianceDOB",
    label: "What is your fiancé(e)'s date of birth?",
    originalLabel: "Fiancé/Fiancée's Date of Birth",
    type: "date",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "DD-MMM-YYYY",
    tooltip: "Enter your fiancé(e)'s date of birth in the format shown on the DS-160.",
  },

  // ------------------------------------------------------------
  // 2. FIANCÉ / FIANCÉE ADDRESS
  // ------------------------------------------------------------

  {
    key: "S08-Q043_FianceStreetAddress1",
    pdfKey: "S08-Q043_FianceStreetAddress1",
    label: "What is your fiancé(e)'s street address?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "House number and street name",
    tooltip: `- Enter your fiancé(e)'s residential street address
- Include the house or building number and street name
- P.O. Box numbers are not allowed`,
  },
  {
    key: "S08-Q044_FianceStreetAddress2",
    pdfKey: "S08-Q044_FianceStreetAddress2",
    label: "Does your fiancé(e)'s address have additional details? (Optional)",
    originalLabel: "Street Address (Line 2) (Optional)",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Apartment, suite, unit, building, etc.",
  },
  {
    key: "S08-Q045_FianceCity",
    pdfKey: "S08-Q045_FianceCity",
    label: "In which city does your fiancé(e) live?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Enter city",
  },
  {
    key: "S08-Q046_FianceStateProvince",
    pdfKey: "S08-Q046_FianceStateProvince",
    label: "In which state or province does your fiancé(e) live?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Enter state or province",
  },
  {
    key: "S08-Q046_FianceStateProvinceNotApplicable",
    pdfKey: "S08-Q046_FianceStateProvinceNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    condition: (data: Record<string, string>) =>
      !data["S08-Q046_FianceStateProvince"]?.trim(),
  },
  {
    key: "S08-Q047_FiancePostalCode",
    pdfKey: "S08-Q047_FiancePostalCode",
    label: "What is the postal code or ZIP Code of your fiancé(e)'s address?",
    originalLabel: "Postal Zone/ZIP Code",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Enter postal code or ZIP Code",
  },
  {
    key: "S08-Q047_FiancePostalCodeNotApplicable",
    pdfKey: "S08-Q047_FiancePostalCodeNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    condition: (data: Record<string, string>) =>
      !data["S08-Q047_FiancePostalCode"]?.trim(),
  },

  // ------------------------------------------------------------
  // 3. FIANCÉ / FIANCÉE OCCUPATION
  // ------------------------------------------------------------

  {
    key: "S08-Q048_FianceOccupation",
    pdfKey: "S08-Q048_FianceOccupation",
    label: "What is your fiancé(e)'s occupation?",
    originalLabel: "Fiancé/Fiancée's Occupation",
    type: "text",
    section: "SECTION 11: Family Information - Fiancé/Fiancée",
    placeholder: "Enter occupation",
    tooltip:
      "Select the occupation that best describes your fiancé(e)'s current work or employment situation.",
  },

  // ============================================================
  // SECTION 12: FAMILY INFORMATION - FORMER SPOUSE
  // ============================================================

  {
    key: "S08-Q049_HasFormerSpouses",
    pdfKey: "S08-Q049_HasFormerSpouses",
    label: "Have you ever been married before?",
    originalLabel: "Do you have any former spouses?",
    type: "radio",
    section: "SECTION 12: Family Information - Former Spouse",
    tooltip: `- Select Yes if you have had one or more previous marriages
- Select No if you have never had a previous spouse
- This includes marriages that ended through divorce, annulment, or death`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q049_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q049_No" },
    ],
  },
  {
    key: "S08-Q050_NumberOfFormerSpouses",
    pdfKey: "S08-Q050_NumberOfFormerSpouses",
    label: "How many former spouses have you had?",
    originalLabel: "Number of Former Spouses",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    section: "SECTION 12: Family Information - Former Spouse",
    placeholder: "Enter number",
    tooltip: `- Enter the total number of your former spouses
- Include all previous marriages, not just your most recent marriage
- Add the details of each former spouse separately`,
    condition: (data: Record<string, string>) =>
      data["S08-Q049_HasFormerSpouses"] === "Yes",
  },
  ...generateFormerSpousesFields(1, 5),

  // ============================================================
  // SECTION 13: FAMILY INFORMATION - DECEASED SPOUSE
  // ============================================================

  {
    key: "S08-Q052_DeceasedSpouseSurname",
    pdfKey: "S08-Q052_DeceasedSpouseSurname",
    label: "What was your deceased spouse's last name?",
    originalLabel: "Surnames",
    type: "text",
    section: "SECTION 13: Family Information - Deceased Spouse",
    placeholder: "Last name",
    condition: (data: Record<string, string>) =>
      data["S01-Q011_MaritalStatus"]?.toUpperCase() === "WIDOWED",
  },
  {
    key: "S08-Q053_DeceasedSpouseGivenNames",
    pdfKey: "S08-Q053_DeceasedSpouseGivenNames",
    label: "What were your deceased spouse's given names?",
    originalLabel: "Given Names",
    type: "text",
    section: "SECTION 13: Family Information - Deceased Spouse",
    placeholder: "First and middle names",
    condition: (data: Record<string, string>) =>
      data["S01-Q011_MaritalStatus"]?.toUpperCase() === "WIDOWED",
  },
  {
    key: "S08-Q054_DateOfMarriage",
    pdfKey: "S08-Q054_DateOfMarriage",
    label: "When did you marry your deceased spouse?",
    originalLabel: "Date of Marriage",
    type: "date",
    section: "SECTION 13: Family Information - Deceased Spouse",
    placeholder: "DD-MMM-YYYY",
    condition: (data: Record<string, string>) =>
      data["S01-Q011_MaritalStatus"]?.toUpperCase() === "WIDOWED",
  },
  {
    key: "S08-Q055_DateSpouseDied",
    pdfKey: "S08-Q055_DateSpouseDied",
    label: "When did your spouse pass away?",
    originalLabel: "Date Spouse Died",
    type: "date",
    section: "SECTION 13: Family Information - Deceased Spouse",
    placeholder: "DD-MMM-YYYY",
    condition: (data: Record<string, string>) =>
      data["S01-Q011_MaritalStatus"]?.toUpperCase() === "WIDOWED",
  },

  // ============================================================
  // SECTION 14: FAMILY INFORMATION - CHILDREN
  // ============================================================

  {
    key: "S08-Q056_HasChildren",
    pdfKey: "S08-Q056_HasChildren",
    label: "Do you have any children?",
    originalLabel: "Do you have any children?",
    type: "radio",
    section: "SECTION 14: Family Information - Children",
    tooltip: `- Select Yes if you have any children.
- Select No if you do not have any children.
- Include children regardless of whether they are traveling with you.`,
    options: [
      { label: "Yes", value: "Yes", pdfKey: "S08-Q056_Yes" },
      { label: "No", value: "No", pdfKey: "S08-Q056_No" },
    ],
  },
  {
    key: "S08-Q057_NumberOfChildren",
    pdfKey: "S08-Q057_NumberOfChildren",
    label: "How many children do you have?",
    originalLabel: "Number of children",
    type: "text",
    pattern: "[0-9]*",
    inputMode: "numeric",
    maxLength: 2,
    section: "SECTION 14: Family Information - Children",
    placeholder: "Enter number of children",
    condition: (data: Record<string, string>) =>
      data["S08-Q056_HasChildren"] === "Yes",
  },
  ...generateChildrenFields(1, 5),

  // ============================================================
  // SECTION 15: WORK / EDUCATION / TRAINING - PRESENT
  // ============================================================

  // ------------------------------------------------------------
  // 1. PRIMARY OCCUPATION
  // ------------------------------------------------------------

  {
    key: "S09-Q001_PrimaryOccupation",
    pdfKey: "S09-Q001_PrimaryOccupation",
    label: "What is your primary occupation?",
    originalLabel: "Primary Occupation",
    type: "dropdown",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Select your primary occupation",
    tooltip: `Select the category that best describes your current primary activity.

- Choose your actual current occupation, not simply your educational qualification.
- If you are not currently working, select NOT EMPLOYED.
- If you are studying, select STUDENT.
- If your occupation does not fit another category, select OTHER.`,
    options: [
      { label: "AGRICULTURE", value: "AGRICULTURE" },
      { label: "ARTIST/PERFORMER", value: "ARTIST/PERFORMER" },
      { label: "BUSINESS", value: "BUSINESS" },
      { label: "COMMUNICATIONS", value: "COMMUNICATIONS" },
      { label: "COMPUTER SCIENCE", value: "COMPUTER SCIENCE" },
      { label: "CULINARY/FOOD SERVICES", value: "CULINARY/FOOD SERVICES" },
      { label: "EDUCATION", value: "EDUCATION" },
      { label: "ENGINEERING", value: "ENGINEERING" },
      { label: "GOVERNMENT", value: "GOVERNMENT" },
      { label: "HOMEMAKER", value: "HOMEMAKER" },
      { label: "LEGAL PROFESSION", value: "LEGAL PROFESSION" },
      { label: "MEDICAL/HEALTH", value: "MEDICAL/HEALTH" },
      { label: "MILITARY", value: "MILITARY" },
      { label: "NATURAL SCIENCE", value: "NATURAL SCIENCE" },
      { label: "NOT EMPLOYED", value: "NOT EMPLOYED" },
      { label: "PHYSICAL SCIENCES", value: "PHYSICAL SCIENCES" },
      { label: "RELIGIOUS VOCATION", value: "RELIGIOUS VOCATION" },
      { label: "RESEARCH", value: "RESEARCH" },
      { label: "RETIRED", value: "RETIRED" },
      { label: "SOCIAL SCIENCE", value: "SOCIAL SCIENCE" },
      { label: "STUDENT", value: "STUDENT" },
      { label: "OTHER", value: "OTHER" },
    ],
  },

  // ------------------------------------------------------------
  // 2. SPECIFY OTHER
  // ------------------------------------------------------------

  {
    key: "S09-Q002_SpecifyOther",
    pdfKey: "S09-Q002_SpecifyOther",
    label: "Please specify your occupation.",
    originalLabel: "Specify Other",
    type: "textarea",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Describe your occupation",
    condition: (data: Record<string, string>) =>
      data["S09-Q001_PrimaryOccupation"] === "OTHER",
  },

  // ------------------------------------------------------------
  // 3. EXPLAIN CURRENT SITUATION
  // ------------------------------------------------------------

  {
    key: "S09-Q003_ExplainNotEmployed",
    pdfKey: "S09-Q003_ExplainNotEmployed",
    label: "Please explain your current situation.",
    originalLabel: "Explain",
    type: "textarea",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Explain your current situation",
    condition: (data: Record<string, string>) =>
      data["S09-Q001_PrimaryOccupation"] === "NOT EMPLOYED",
  },

  // ------------------------------------------------------------
  // 4. PRESENT EMPLOYER OR SCHOOL NAME
  // ------------------------------------------------------------

  {
    key: "S09-Q004_PresentEmployerSchoolName",
    pdfKey: "S09-Q004_PresentEmployerSchoolName",
    label: "What is the name of your current employer or school?",
    originalLabel: "Present Employer or School Name",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter employer or school name",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },

  // ------------------------------------------------------------
  // 5. PRESENT EMPLOYER OR SCHOOL ADDRESS
  // ------------------------------------------------------------

  {
    key: "S09-Q005_EmployerStreetAddress1",
    pdfKey: "S09-Q005_EmployerStreetAddress1",
    label: "What is the street address of your employer or school?",
    originalLabel: "Street Address (Line 1)",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Street address",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q006_EmployerStreetAddress2",
    pdfKey: "S09-Q006_EmployerStreetAddress2",
    label: "Does the address have additional details? (Optional)",
    originalLabel: "Street Address (Line 2) *Optional",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Apartment, suite, unit, building, etc.",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q007_EmployerCity",
    pdfKey: "S09-Q007_EmployerCity",
    label: "In which city is your employer or school located?",
    originalLabel: "City",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter city",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q008_EmployerStateProvince",
    pdfKey: "S09-Q008_EmployerStateProvince",
    label: "In which state or province is your employer or school located?",
    originalLabel: "State/Province",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter state or province",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q009_EmployerStateNotApplicable",
    pdfKey: "S09-Q009_EmployerStateNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 15: Work / Education / Training - Present",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ) &&
      !data["S09-Q008_EmployerStateProvince"]?.trim(),
  },
  {
    key: "S09-Q010_EmployerPostalCode",
    pdfKey: "S09-Q010_EmployerPostalCode",
    label: "What is the postal code or ZIP Code of your employer or school?",
    originalLabel: "Postal Zone/ZIP Code",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter postal code",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q011_EmployerPostalNotApplicable",
    pdfKey: "S09-Q011_EmployerPostalNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 15: Work / Education / Training - Present",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ) &&
      !data["S09-Q010_EmployerPostalCode"]?.trim(),
  },
  {
    key: "S09-Q012_EmployerPhone",
    pdfKey: "S09-Q012_EmployerPhone",
    label: "What is the phone number of your employer or school?",
    originalLabel: "Phone Number",
    type: "text",
    inputMode: "tel",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter phone number",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q013_EmployerCountry",
    pdfKey: "S09-Q013_EmployerCountry",
    label: "In which country or region is your employer or school located?",
    originalLabel: "Country/Region",
    type: "dropdown",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Select country/region",
    options: [],
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },

  // ------------------------------------------------------------
  // 6. START DATE
  // ------------------------------------------------------------

  {
    key: "S09-Q014_EmploymentStartDate",
    pdfKey: "S09-Q014_EmploymentStartDate",
    label: "When did you start working at this employer or attending this school?",
    originalLabel: "Start Date",
    type: "date",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "DD-MMM-YYYY",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },

  // ------------------------------------------------------------
  // 7. MONTHLY INCOME
  // ------------------------------------------------------------

  {
    key: "S09-Q015_MonthlyIncome",
    pdfKey: "S09-Q015_MonthlyIncome",
    label: "What is your monthly income in your local currency?",
    originalLabel: "Monthly Income in Local Currency (if employed)",
    type: "text",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Enter monthly income",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
  {
    key: "S09-Q016_IncomeNotApplicable",
    pdfKey: "S09-Q016_IncomeNotApplicable",
    label: "Does Not Apply",
    originalLabel: "Does Not Apply",
    type: "checkbox",
    section: "SECTION 15: Work / Education / Training - Present",
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ) &&
      !data["S09-Q015_MonthlyIncome"]?.trim(),
  },

  // ------------------------------------------------------------
  // 8. DUTIES / RESPONSIBILITIES
  // ------------------------------------------------------------

  {
    key: "S09-Q017_CurrentDuties",
    pdfKey: "S09-Q017_CurrentDuties",
    label: "Briefly describe your duties or responsibilities.",
    originalLabel: "Briefly describe your duties:",
    type: "textarea",
    section: "SECTION 15: Work / Education / Training - Present",
    placeholder: "Describe your current job duties or responsibilities",
    tooltip: `- Briefly explain your main responsibilities.
- Use simple, factual language.
- If you are a student, describe your course of study or educational activities where applicable.`,
    condition: (data: Record<string, string>) =>
      Boolean(data["S09-Q001_PrimaryOccupation"]) &&
      !["HOMEMAKER", "NOT EMPLOYED", "RETIRED"].includes(
        data["S09-Q001_PrimaryOccupation"]
      ),
  },
];

export const pdfSectionTitles: Record<string, string> = {
  // SECTION 1
  "SECTION 1: Personal Information": "SECTION 1: PERSONAL INFORMATION",

  // SECTION 2
  "SECTION 2: Personal Information": "SECTION 2: PERSONAL INFORMATION 2",

  // SECTION 3
  "SECTION 3: TRAVEL INFORMATION": "SECTION 3: TRAVEL INFORMATION",

  // SECTION 4
  "SECTION 4: Travel Companions": "SECTION 4: TRAVEL COMPANIONS",
  "SECTION 4: Passport Information": "SECTION 4: PASSPORT INFORMATION",

  // SECTION 5
  "SECTION 5: Previous U.S. Travel Information": "SECTION 5: PREVIOUS U.S. TRAVEL INFORMATION",

  // SECTION 6
  "SECTION 6: Address and Phone": "SECTION 6: ADDRESS AND PHONE",

  // SECTION 7
  "SECTION 7: Passport Information": "SECTION 7: PASSPORT INFORMATION",
  "SECTION 8: U.S. Point of Contact Information":
    "SECTION 8: U.S. POINT OF CONTACT INFORMATION",

  // SECTION 9
  "SECTION 9: Family Information - Relatives": "SECTION 9: FAMILY INFORMATION - RELATIVES",
  "SECTION 9: Family Information - Immediate Relatives":
    "SECTION 9: FAMILY INFORMATION - RELATIVES",
  "SECTION 9: Family Information - Other Relatives":
    "SECTION 9: FAMILY INFORMATION - RELATIVES",

  // SECTION 10
  "SECTION 10: Family Information - Spouse": "SECTION 10: FAMILY INFORMATION - SPOUSE",

  // SECTION 11
  "SECTION 11: Family Information - Fiancé/Fiancée":
    "SECTION 11: FAMILY INFORMATION - FIANCÉ/FIANCÉE",

  // SECTION 12
  "SECTION 12: Family Information - Former Spouse":
    "SECTION 12: FAMILY INFORMATION - FORMER SPOUSE",

  // SECTION 13
  "SECTION 13: Family Information - Deceased Spouse":
    "SECTION 13: FAMILY INFORMATION - DECEASED SPOUSE",

  // SECTION 14
  "SECTION 14: Family Information - Children": "SECTION 14: FAMILY INFORMATION - CHILDREN",

  // SECTION 15
  "SECTION 15: Work / Education / Training - Present":
    "SECTION 15: WORK / EDUCATION / TRAINING - PRESENT",
};

export const getInitialFormData = () => {
  const data: Record<string, string> = {};
  formFields.forEach((f) => (data[f.key] = f.value ?? ""));
  return data;
};

export const sectionIntroMessages: Record<string, { greeting: string; message: string }> = {
  "SECTION 1: Personal Information": {
    greeting: "Let's start with your personal details",
    message:
      "First, we will collect your full legal name, native script name, any other names you have used, sex, marital status, and birth details as they appear on your passport.",
  },
  "SECTION 2: Personal Information": {
    greeting: "Your nationality and identification numbers",
    message:
      "Please tell us about your current nationality, any other nationalities or permanent residences, and your government identification numbers.",
  },
  "SECTION 3: TRAVEL INFORMATION": {
    greeting: "Your U.S. travel information",
    message:
      "Tell us the purpose of your trip, your planned travel dates and flights, where you will stay in the U.S., and who is paying for your trip.",
  },
  "SECTION 4: Travel Companions": {
    greeting: "People traveling with you",
    message:
      "Let us know if anyone else is traveling with you on this trip—either as part of an organized group or as individual companions.",
  },
  "SECTION 4: Passport Information": {
    greeting: "Lost or stolen passport history",
    message:
      "Let us know if you have ever lost a passport or had one stolen, and provide details if applicable.",
  },
  "SECTION 5: Previous U.S. Travel Information": {
    greeting: "Your previous U.S. travel and visa history",
    message:
      "Tell us about any past visits to the United States, U.S. driver's licenses, previous U.S. visas, visa refusals, permanent residence, or immigrant petitions.",
  },
  "SECTION 6: Address and Phone": {
    greeting: "Your address, phone, and social media",
    message:
      "Please enter your current home address along with any phone numbers, email addresses, and social media accounts you have used in the last five years.",
  },
  "SECTION 7: Passport Information": {
    greeting: "Your passport or travel document",
    message:
      "Please provide your passport type, number, issuing authority, place of issue, issuance/expiration dates, and any lost or stolen passport history.",
  },
  "SECTION 8: U.S. Point of Contact Information": {
    greeting: "Your U.S. point of contact",
    message:
      "Please provide the name, organization, relationship, address, and contact details for your point of contact in the United States.",
  },
  "SECTION 9: Family Information - Relatives": {
    greeting: "Your parents' information",
    message:
      "Please provide your father's and mother's names, dates of birth, and whether they are living or currently in the United States.",
  },
  "SECTION 9: Family Information - Immediate Relatives": {
    greeting: "Immediate relatives in the U.S.",
    message:
      "Tell us if you have a spouse, fiancé(e), child, or sibling currently in the United States.",
  },
  "SECTION 9: Family Information - Other Relatives": {
    greeting: "Other relatives in the U.S.",
    message:
      "Let us know if you have any other relatives (such as grandparents, aunts, uncles, or cousins) in the United States.",
  },
  "SECTION 10: Family Information - Spouse": {
    greeting: "Your spouse's information",
    message:
      "Please provide your spouse's full name, date of birth, nationality, place of birth, and current residential address.",
  },
  "SECTION 11: Family Information - Fiancé/Fiancée": {
    greeting: "Your fiancé(e)'s information",
    message:
      "Please provide your fiancé(e)'s full name, date of birth, current residential address, and occupation.",
  },
  "SECTION 12: Family Information - Former Spouse": {
    greeting: "Previous marriages",
    message:
      "Let us know if you have any former spouses and, if so, provide details about each previous marriage.",
  },
  "SECTION 13: Family Information - Deceased Spouse": {
    greeting: "Deceased spouse's information",
    message:
      "Please provide your deceased spouse's full name, date of marriage, and date of death.",
  },
  "SECTION 14: Family Information - Children": {
    greeting: "Your children's information",
    message:
      "Let us know if you have any children and, if so, provide their personal details, birth information, and travel plans.",
  },
  "SECTION 15: Work / Education / Training - Present": {
    greeting: "Your current work or education",
    message:
      "Please tell us about your primary occupation and, if employed or studying, your current employer or school details.",
  },
};

export const ds160Config = {
  formId,
  formTitle,
  formSubtitle,
  formFields,
};

export default ds160Config;
