/**
 * POST /api/journeys/[id]/sync-steps
 *
 * Syncs missing steps from the JSON config into an existing journey.
 * Used to "patch" journeys created before new steps were added to the config.
 *
 * Steps that already exist in the DB (by step_key) are left untouched.
 * Only truly missing steps are inserted.
 */

import { NextRequest, NextResponse } from "next/server";
import { ConfigLoader } from "@/lib/journey/config-loader";
import { E, msg } from "@/lib/errors";
import * as db from "@/lib/journey/data-access";

import { journeyConfigKeyFor } from "@/lib/journey/journeyConfig";

// Shared with post-payment provisioning so every seeding path loads the same config
// (CR-2 reuses ir-2.json instead of looking for a cr-2.json that does not exist).
function configTypeFromJourneyType(journeyType: string) {
  return journeyConfigKeyFor(journeyType);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const journeyId = (await params).id;

    // Verify journey exists
    const journey = await db.getJourneyDB(journeyId);
    if (!journey) {
      return NextResponse.json({ success: false, error: "Journey not found" }, { status: 404 });
    }

    // Load the config JSON
    const configType = configTypeFromJourneyType(journey.journey_type);
    const isF1Journey = configType === "f1";
    const configPath = `data/visa-category/${configType}.json`;
    const rawJSON = ConfigLoader.loadJourneyJSON(configPath);

    // Get existing chapters from DB
    const existingChapters = await db.getChaptersForJourneyDB(journeyId);

    // Get all existing steps from DB (by step_key)
    const existingSteps = await db.getStepsForJourneyDB(journeyId);
    const existingStepsByKey = new Map(existingSteps.map((step) => [step.step_key, step]));
    const chaptersInput = ConfigLoader.transformChaptersInput(rawJSON.chapters);

    let newStepsAdded = 0;
    const addedKeys: string[] = [];

    for (let ci = 0; ci < rawJSON.chapters.length; ci++) {
      const rawChapter = rawJSON.chapters[ci];
      let dbChapter = existingChapters.find((ch) => ch.chapter_key === rawChapter.chapter_key);

      if (!dbChapter) {
        try {
          dbChapter = await db.createChapterDB(journeyId, chaptersInput[ci]);
        } catch (chapterErr) {
          console.error(
            `[sync-steps] Failed to create chapter ${rawChapter.chapter_key}:`,
            chapterErr
          );
          continue;
        }
      }

      const stepsInput = ConfigLoader.transformStepsInput(rawChapter.steps, rawChapter.chapter_key);

      for (const stepInput of stepsInput) {
        const existingStep = existingStepsByKey.get(stepInput.step_key);

        if (!existingStep) {
          // Step is missing from DB — insert it.
          try {
            await db.createStepDB(dbChapter.id, stepInput);
            newStepsAdded++;
            addedKeys.push(stepInput.step_key);

            console.log(`[sync-steps] Added missing step: ${stepInput.step_key}`);
          } catch (err) {
            console.error(`[sync-steps] Failed to add step ${stepInput.step_key}:`, err);
          }

          continue;
        }

        // Existing steps: reconcile only static F-1 metadata.
        if (isF1Journey) {
          const current = (existingStep.metadata ?? {}) as Record<string, unknown>;

          const incoming = (stepInput.metadata ?? {}) as Record<string, unknown>;

          const lastVerifiedChanged =
            incoming.last_verified !== undefined &&
            current.last_verified !== incoming.last_verified;

          const officialSourceUrlChanged =
            incoming.official_source_url !== undefined &&
            current.official_source_url !== incoming.official_source_url;

          // Avoid unnecessary database updates.
          if (lastVerifiedChanged || officialSourceUrlChanged) {
            const nextMetadata = {
              ...current,
              ...(incoming.last_verified !== undefined && {
                last_verified: incoming.last_verified,
              }),
              ...(incoming.official_source_url !== undefined && {
                official_source_url: incoming.official_source_url,
              }),
            };

            try {
              await db.updateStepDB(existingStep.id, {
                metadata: nextMetadata,
              });

              console.log(`[sync-steps] Updated static metadata for step: ${stepInput.step_key}`);
            } catch (err) {
              console.error(
                `[sync-steps] Failed to update metadata for step ${stepInput.step_key}:`,
                err
              );
            }
          }
        }
      }
    }

    console.log(`[sync-steps] Journey ${journeyId}: ${newStepsAdded} new steps added`);

    return NextResponse.json({
      success: true,
      data: {
        journey_id: journeyId,
        steps_added: newStepsAdded,
        added_step_keys: addedKeys,
        message:
          newStepsAdded === 0
            ? "All steps already in sync"
            : `${newStepsAdded} missing steps added to journey`,
      },
    });
  } catch (error) {
    console.error(`[sync-steps] Error:`, error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to sync steps",
      },
      { status: 500 }
    );
  }
}
