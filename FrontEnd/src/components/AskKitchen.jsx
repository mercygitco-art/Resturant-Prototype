import React, { useEffect, useState } from "react";

export function AskKitchen({ items }) {
  // The host integration is optional, so keep its readiness separate from question state.
  const [sample, setSample] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);

  // Initialize the optional host-provided concierge once and ignore late setup results after unmount.
  useEffect(() => {
    let cancelled = false;
    const concierge = window.claude;
    if (!concierge?.use) return undefined;

    concierge
      .use("sample")
      .then((sampleFunction) => {
        if (!cancelled && typeof sampleFunction === "function") {
          setSample(() => sampleFunction);
        }
      })
      .catch((error) => {
        console.warn("The kitchen concierge could not be initialized.", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function requestRecommendation() {
    // Prevent empty or overlapping requests before building the prompt.
    const guestQuestion = question.trim();
    if (!guestQuestion || !sample || asking) return;

    // Send only current menu details so recommendations stay within available dishes.
    const menu = items
      .map(
        (item) =>
          `${item.name} (${item.price}) [${(item.dietaryTags || []).join(", ")}]`,
      )
      .join("; ");
    const prompt = [
      "You are the dining concierge for Sorrel, a wood-fired restaurant.",
      "Recommend 2 to 3 dishes from this menu only, in under 90 words, plain text with no markdown.",
      "Be honest about the dietary tags (V vegetarian, VG vegan, GF gluten-free, N contains nuts).",
      "If the guest mentions allergies, tell them to confirm with staff when booking.",
      `Menu: ${menu}`,
      `Guest says: ${guestQuestion}`,
    ].join("\n");

    setAsking(true);
    setAnswer("Thinking…");
    try {
      // The host integration receives the menu and guest prompt and streams text back into this section.
      await sample(prompt, {
        cache: false,
        onText: (result) => setAnswer(result.text),
      });
    } catch (error) {
      setAnswer(
        error?.code === "not_granted"
          ? "Permission was declined, so the concierge is unavailable."
          : "The concierge is unavailable right now. Try again in a moment.",
      );
    } finally {
      setAsking(false);
    }
  }

  // Keep the feature out of the page when the host has not provided the concierge API.
  if (!sample) return null;

  // Expose request progress and streamed results through a polite live region for assistive technology.
  return (
    <section className="sec" id="ask">
      <div className="wrap">
        <h2>Ask the kitchen</h2>
        <div className="ask">
          <label htmlFor="ask-q">
            What are you in the mood for? Mention diets, allergies or the
            occasion.
            <textarea
              id="ask-q"
              rows={3}
              placeholder="Vegan, something light, celebrating a birthday..."
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />
          </label>
          <div>
            <button
              type="button"
              disabled={asking || !question.trim()}
              onClick={requestRecommendation}
            >
              {asking ? "Thinking…" : "Get a recommendation"}
            </button>
          </div>
          <p id="ask-o" role="status" aria-live="polite">
            {answer}
          </p>
        </div>
      </div>
    </section>
  );
}
