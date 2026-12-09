"use client";

import React, { useState, useEffect } from "react";
import { usePolioWizard } from "../../PolioContext";
import { MapPin } from "lucide-react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";

interface District {
  id: string;
  name: string;
  cities: string[];
}

interface Province {
  id: string;
  name: string;
  districts: District[];
}

import locationsData from "../../data/locations.json";

export default function LocationStep() {
  const { state, setLocation, setCurrentStep, completeStep } = usePolioWizard();

  const [selectedProvince, setSelectedProvince] = useState(state.location?.province || "");
  const [selectedDistrict, setSelectedDistrict] = useState(state.location?.district || "");
  const [selectedCity, setSelectedCity] = useState(state.location?.city || "");

  const [availableDistricts, setAvailableDistricts] = useState<District[]>([]);
  const [availableCities, setAvailableCities] = useState<string[]>([]);

  useEffect(() => {
    if (selectedProvince) {
      const province = locationsData.provinces.find((p: Province) => p.id === selectedProvince);
      setAvailableDistricts(province?.districts || []);

      if (state.location?.province !== selectedProvince) {
        setSelectedDistrict("");
        setSelectedCity("");
      }
    }
  }, [selectedProvince, state.location?.province]);

  useEffect(() => {
    if (selectedDistrict) {
      const province = locationsData.provinces.find((p: Province) => p.id === selectedProvince);
      const district = province?.districts.find((d: District) => d.id === selectedDistrict);
      setAvailableCities(district?.cities || []);

      if (state.location?.district !== selectedDistrict) {
        setSelectedCity("");
      }
    }
  }, [selectedDistrict, selectedProvince, state.location?.district]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocation({
      province: selectedProvince,
      district: selectedDistrict,
      city: selectedCity,
    });
    // The previous form didn't navigate forward, but setting location saves it.
    completeStep(2);
    setCurrentStep(3);
  };

  const handleBack = () => {
    setCurrentStep(1);
  };

  const isFormValid = selectedProvince && selectedDistrict && selectedCity;

  return (
    <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="mb-8">
        <div className="inline-flex items-center justify-center mb-4 text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 px-3 py-1 rounded-full">
          Location Details
        </div>
        <h2 className="text-3xl font-bold text-strong mb-3 tracking-tight flex items-center gap-3">
          <MapPin className="w-8 h-8 text-primary" />
          Where do you live?
        </h2>
        <p className="text-subtle text-lg max-w-xl">
          Your current residential address helps determine the nearest EPI vaccination centers.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 bg-surface-raised border border-line p-6 md:p-8 rounded-2xl shadow-sm"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-default mb-2">Country</label>
            <input
              type="text"
              value="Pakistan"
              disabled
              className="w-full px-4 py-3 rounded-xl border border-line bg-surface-sunken text-subtle cursor-not-allowed focus:outline-hidden"
            />
            <p className="text-xs text-subtle mt-1.5">
              This wizard is specifically for the Polio Vaccination Certificate in Pakistan.
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-default mb-2">
              Province / Territory <span className="text-danger">*</span>
            </label>
            <CustomDropdown
              value={selectedProvince}
              onChange={setSelectedProvince}
              options={locationsData.provinces.map((province: Province) => ({
                value: province.id,
                label: province.name,
              }))}
              placeholder="Select Province / Territory"
              className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:bg-surface-sunken [&_button]:hover:bg-surface-raised"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-default mb-2">
              District <span className="text-danger">*</span>
            </label>
            <CustomDropdown
              value={selectedDistrict}
              onChange={setSelectedDistrict}
              options={availableDistricts.map((district: District) => ({
                value: district.id,
                label: district.name,
              }))}
              placeholder={selectedProvince ? "Select District" : "Select Province First"}
              disabled={!selectedProvince}
              className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:bg-surface-sunken [&_button]:hover:bg-surface-raised"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-default mb-2">
              City / Area <span className="text-danger">*</span>
            </label>
            <CustomDropdown
              value={selectedCity}
              onChange={setSelectedCity}
              options={availableCities.map((city: string) => ({ value: city, label: city }))}
              placeholder={selectedDistrict ? "Select City / Area" : "Select District First"}
              disabled={!selectedDistrict}
              className="w-full [&_button]:w-full [&_button]:min-w-0 [&_button]:bg-surface-sunken [&_button]:hover:bg-surface-raised"
            />
          </div>
        </div>

        <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 mt-6">
          <p className="text-sm text-primary leading-relaxed">
            <span className="font-bold flex items-center gap-2 mb-1">
              <MapPin className="w-4 h-4" /> Why location matters:
            </span>
            For a Polio Vaccination Certificate, your residential address dictates the specific
            vaccination center you must visit. Ensuring this matches your supporting documents can
            be helpful.
          </p>
        </div>

        <div className="flex justify-between items-center pt-6 border-t border-line mt-8">
          <button
            type="button"
            onClick={handleBack}
            className="text-subtle hover:text-strong font-medium px-4 py-2 hover:bg-surface-sunken rounded-lg transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
            Back
          </button>
          <div className="flex items-center gap-4">
            <div className="text-sm font-bold text-faint uppercase tracking-widest hidden sm:block">
              Step 2 of 5
            </div>
            <button
              type="submit"
              disabled={!isFormValid}
              className="bg-primary hover:bg-primary/90 disabled:bg-line disabled:cursor-not-allowed text-primary-foreground px-6 py-2.5 rounded-lg font-medium transition-colors shadow-md shadow-primary/20"
            >
              Next
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
