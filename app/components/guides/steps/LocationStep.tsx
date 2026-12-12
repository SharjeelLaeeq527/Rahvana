"use client";

import { motion } from "framer-motion";
import { Info } from "lucide-react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";

interface Province {
  name: string;
  districts: string[];
}

interface LocationData {
  title: string;
  description: string;
  country: string;
  country_note: string;
  location_note: string;
  provinces: Province[];
}

interface LocationStepProps {
  province: string | null;
  district: string | null;
  city: string | null;
  onProvinceChange: (val: string) => void;
  onDistrictChange: (val: string) => void;
  onCityChange: (val: string) => void;
  data?: LocationData;
}

const LocationStep = ({
  province,
  district,
  city,
  onProvinceChange,
  onDistrictChange,
  onCityChange,
  data,
}: LocationStepProps) => {
  const title = data?.title || "Location Information";
  const description = data?.description || "";
  const country = data?.country || "Pakistan";
  const countryNote = data?.country_note || "";
  const locationNote = data?.location_note || "";
  const provinces = data?.provinces || [];
  const selectedProvince = provinces.find((p) => p.name === province);
  const districts = selectedProvince?.districts || [];

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <h2 className="text-[1.75rem] font-extrabold text-strong mb-2 font-['Plus_Jakarta_Sans','Inter',system-ui,sans-serif]">
        {title}
      </h2>

      <p className="text-[0.95rem] text-subtle mb-8">{description}</p>

      <div className="flex flex-col gap-6 max-w-135">
        {/* Country */}
        <div>
          <label className="block text-sm font-semibold text-default mb-1.5">
            Country
          </label>

          <input
            type="text"
            readOnly
            value={country}
            className="w-full px-4 py-3 text-[0.9rem] border border-line rounded-[10px] bg-surface-sunken text-subtle cursor-default"
          />

          <p className="text-[0.78rem] text-brand-text mt-1.5">{countryNote}</p>
        </div>

        {/* Province */}
        <div>
          <label className="block text-sm font-semibold text-default mb-1.5">
            Province / Territory <span className="text-danger">*</span>
          </label>

          <CustomDropdown
            value={province || ""}
            onChange={(val) => {
              onProvinceChange(val);
              onDistrictChange("");
              onCityChange("");
            }}
            options={provinces.map((p) => ({ value: p.name, label: p.name }))}
            placeholder="Select Province"
            className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:px-4 [&_button]:py-3"
          />
        </div>

        {/* City */}
        <div>
          <label className="block text-sm font-semibold text-default mb-1.5">
            City / Area <span className="text-danger">*</span>
          </label>

          <input
            type="text"
            placeholder={province ? "Enter your City / Area" : "Select Province First"}
            value={city || ""}
            onChange={(e) => onCityChange(e.target.value)}
            disabled={!province}
            className={`w-full px-4 py-3 text-[0.9rem] border border-line rounded-[10px] bg-surface-raised text-strong focus:outline-none ${
              !province ? "opacity-60 cursor-not-allowed" : "cursor-text"
            }`}
          />
        </div>

        {/* District */}
        <div>
          <label className="block text-sm font-semibold text-default mb-1.5">
            District <span className="text-danger">*</span>
          </label>

          <CustomDropdown
            value={district || ""}
            onChange={(val) => onDistrictChange(val)}
            disabled={!city}
            options={districts.map((d) => ({ value: d, label: d }))}
            placeholder={city ? "Select District" : "Enter City First"}
            className={`w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:px-4 [&_button]:py-3 ${
              !city ? "[&_button]:opacity-60 [&_button]:cursor-not-allowed" : ""
            }`}
          />
        </div>

        {/* Info Card */}
        <div className="p-4 rounded-xl bg-brand-soft border border-primary/30 flex gap-3 items-start">
          <Info className="w-4.5 h-4.5 text-brand-text shrink-0 mt-0.5" />
          <p className="text-[0.83rem] leading-[1.6] text-brand-text">{locationNote}</p>
        </div>
      </div>
    </motion.div>
  );
};

export default LocationStep;
