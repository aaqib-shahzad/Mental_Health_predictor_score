
(() => {
  "use strict";

  const API_BASE = "http://127.0.0.1:2200";

  // DOM elements
  const form = document.getElementById("predict-form");
  const submitBtn = document.getElementById("submit-btn");
  const resetBtn = document.getElementById("reset-btn");
  const errorRetryBtn = document.getElementById("error-retry-btn");

  const stateIdle = document.getElementById("state-idle");
  const stateLoading = document.getElementById("state-loading");
  const stateResult = document.getElementById("state-result");
  const stateError = document.getElementById("state-error");

  const scoreNumberEl = document.getElementById("score-number");
  const scoreBandEl = document.getElementById("score-band");
  const scoreContextEl = document.getElementById("score-context");
  const gaugeFill = document.getElementById("gauge-fill");

  const errorLabelEl = document.getElementById("error-label");
  const errorCopyEl = document.getElementById("error-copy");

  const segGroup = document.getElementById("stress_level_group");
  const stressHiddenInput = document.getElementById("stress_level");

  const GAUGE_ARC_LENGTH = 314;

  if (!form) {
    console.error("Could not find the predict-form element.");
    return;
  }

  // ---------------------------------------------------------
  // DRAW GAUGE TICKS
  // ---------------------------------------------------------

  function drawTicks() {
    document.querySelectorAll(".gauge-ticks").forEach((group) => {
      group.innerHTML = "";

      const cx = 120;
      const cy = 140;
      const outerRadius = 100;
      const innerRadius = 90;

      for (let i = 0; i <= 10; i += 2) {
        const angle = Math.PI - (i / 10) * Math.PI;

        const x1 = cx + outerRadius * Math.cos(angle);
        const y1 = cy - outerRadius * Math.sin(angle);

        const x2 = cx + innerRadius * Math.cos(angle);
        const y2 = cy - innerRadius * Math.sin(angle);

        const line = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "line"
        );

        line.setAttribute("x1", x1.toFixed(1));
        line.setAttribute("y1", y1.toFixed(1));
        line.setAttribute("x2", x2.toFixed(1));
        line.setAttribute("y2", y2.toFixed(1));

        group.appendChild(line);
      }
    });
  }

  drawTicks();

  // ---------------------------------------------------------
  // STRESS LEVEL BUTTONS
  // ---------------------------------------------------------

  if (segGroup && stressHiddenInput) {
    segGroup.querySelectorAll(".seg-btn").forEach((button) => {
      button.addEventListener("click", () => {
        segGroup.querySelectorAll(".seg-btn").forEach((item) => {
          item.classList.remove("active");
        });

        button.classList.add("active");
        stressHiddenInput.value = button.dataset.value;

        clearFieldError(stressHiddenInput);
      });
    });
  }

  // ---------------------------------------------------------
  // FIELD ERROR FUNCTIONS
  // ---------------------------------------------------------

  function getFieldWrapper(input) {
    return input ? input.closest(".field") : null;
  }

  function setFieldError(input, message) {
    if (!input) return;

    const wrapper = getFieldWrapper(input);
    if (!wrapper) return;

    wrapper.classList.add("field-error");

    const errorMessage = wrapper.querySelector(".error-msg");

    if (errorMessage) {
      errorMessage.textContent = message;
    }
  }

  function clearFieldError(input) {
    if (!input) return;

    const wrapper = getFieldWrapper(input);
    if (!wrapper) return;

    wrapper.classList.remove("field-error");

    const errorMessage = wrapper.querySelector(".error-msg");

    if (errorMessage) {
      errorMessage.textContent = "";
    }
  }

  function clearAllErrors() {
    form.querySelectorAll(".field").forEach((field) => {
      field.classList.remove("field-error");
    });

    form.querySelectorAll(".error-msg").forEach((message) => {
      message.textContent = "";
    });
  }

  // ---------------------------------------------------------
  // COLLECT FORM DATA
  // ---------------------------------------------------------

  function collectPayload() {
    const fd = new FormData(form);

    function numberValue(name, parser) {
      const value = fd.get(name);

      if (value === null || String(value).trim() === "") {
        return NaN;
      }

      return parser(value);
    }

    return {
      age: numberValue("age", (v) => parseInt(v, 10)),
      gender: fd.get("gender") || "",
      country: (fd.get("country") || "").trim(),
      academic_level: fd.get("academic_level") || "",
      most_used_platform: fd.get("most_used_platform") || "",
      purpose_of_use: fd.get("purpose_of_use") || "",

      avg_daily_usage_hours: numberValue(
        "avg_daily_usage_hours",
        parseFloat
      ),

      daily_unlocks: numberValue(
        "daily_unlocks",
        (v) => parseInt(v, 10)
      ),

      study_hours: numberValue("study_hours", parseFloat),

      physical_activity_hours: numberValue(
        "physical_activity_hours",
        parseFloat
      ),

      sleep_hours_per_night: numberValue(
        "sleep_hours_per_night",
        parseFloat
      ),

      stress_level: fd.get("stress_level") || "",
    };
  }

  // ---------------------------------------------------------
  // CLIENT-SIDE VALIDATION
  // ---------------------------------------------------------

  function validate(payload) {
    const errors = [];

    const numericFields = [
      ["age", 10, 100],
      ["avg_daily_usage_hours", 0, 24],
      ["daily_unlocks", 0, Infinity],
      ["study_hours", 0, 24],
      ["physical_activity_hours", 0, 24],
      ["sleep_hours_per_night", 0, 24],
    ];

    numericFields.forEach(([key, min, max]) => {
      const input = document.getElementById(key);
      const value = payload[key];

      if (!Number.isFinite(value)) {
        errors.push([input, "Enter a valid number."]);
      } else if (value < min || value > max) {
        errors.push([
          input,
          `Value must be between ${min} and ${
            max === Infinity ? "a valid positive number" : max
          }.`,
        ]);
      }
    });

    const requiredFields = [
      "gender",
      "country",
      "academic_level",
      "most_used_platform",
      "purpose_of_use",
    ];

    requiredFields.forEach((key) => {
      const input = document.getElementById(key);

      if (!payload[key] || String(payload[key]).trim() === "") {
        errors.push([input, "This field is required."]);
      }
    });

    if (!payload.stress_level) {
      errors.push([stressHiddenInput, "Please select a stress level."]);
    }

    return errors;
  }

  // ---------------------------------------------------------
  // CONVERT TO FASTAPI FIELD NAMES
  // ---------------------------------------------------------

  function createApiPayload(payload) {
    return {
      Age: payload.age,
      Gender: payload.gender,
      Country: payload.country,
      Academic_Level: payload.academic_level,
      Most_Used_Platform: payload.most_used_platform,
      Purpose_Of_Use: payload.purpose_of_use,
      Avg_Daily_Usage_Hours: payload.avg_daily_usage_hours,
      Daily_Unlocks: payload.daily_unlocks,
      Study_Hours: payload.study_hours,
      Physical_Activity_Hours: payload.physical_activity_hours,
      Sleep_Hours_Per_Night: payload.sleep_hours_per_night,
      Stress_Level: payload.stress_level,
    };
  }

  // ---------------------------------------------------------
  // SWITCH UI STATES
  // ---------------------------------------------------------

  function showState(name) {
    const states = {
      idle: stateIdle,
      loading: stateLoading,
      result: stateResult,
      error: stateError,
    };

    Object.values(states).forEach((element) => {
      if (element) element.hidden = true;
    });

    if (states[name]) {
      states[name].hidden = false;
    }
  }

  function setSubmitting(isSubmitting) {
    if (!submitBtn) return;

    submitBtn.disabled = isSubmitting;
    submitBtn.classList.toggle("loading", isSubmitting);
  }

  // ---------------------------------------------------------
  // SCORE CATEGORY
  // ---------------------------------------------------------

  function bandFor(score) {
    if (score < 4) {
      return {
        label: "Signal: strained",
        context:
          "Your responses suggest elevated strain right now. Small shifts in sleep or screen time can go a long way.",
      };
    }

    if (score < 7) {
      return {
        label: "Signal: balanced",
        context:
          "Your rhythm looks fairly steady, with some room to recover and reset.",
      };
    }

    return {
      label: "Signal: strong",
      context:
        "Your habits point to a well-supported baseline. Keep reviewing your daily habits.",
    };
  }

  // ---------------------------------------------------------
  // DISPLAY RESULT
  // ---------------------------------------------------------

  function renderResult(score) {
    const clampedScore = Math.max(0, Math.min(10, score));
    const category = bandFor(clampedScore);

    if (scoreNumberEl) {
      scoreNumberEl.textContent = score.toFixed(2);
    }

    if (scoreBandEl) {
      scoreBandEl.textContent = category.label;
    }

    if (scoreContextEl) {
      scoreContextEl.textContent = category.context;
    }

    if (gaugeFill) {
      gaugeFill.style.transition = "none";
      gaugeFill.style.strokeDashoffset = String(GAUGE_ARC_LENGTH);

      requestAnimationFrame(() => {
        gaugeFill.style.transition = "";

        const offset =
          GAUGE_ARC_LENGTH * (1 - clampedScore / 10);

        gaugeFill.style.strokeDashoffset = String(offset);
      });
    }

    showState("result");
  }

  // ---------------------------------------------------------
  // DISPLAY ERROR
  // ---------------------------------------------------------

  function renderError(title, message) {
    if (errorLabelEl) {
      errorLabelEl.textContent = title;
    }

    if (errorCopyEl) {
      errorCopyEl.textContent = message;
    }

    showState("error");
  }

  // ---------------------------------------------------------
  // HANDLE FASTAPI VALIDATION ERRORS
  // ---------------------------------------------------------

  function applyServerValidationErrors(detail) {
    if (!Array.isArray(detail)) return false;

    let matched = false;

    detail.forEach((error) => {
      const fieldName = Array.isArray(error.loc)
        ? error.loc[error.loc.length - 1]
        : null;

      if (!fieldName) return;

      const fieldId = String(fieldName).toLowerCase();

      const input =
        fieldId === "stress_level"
          ? stressHiddenInput
          : document.getElementById(fieldId);

      if (input) {
        setFieldError(input, error.msg || "Invalid value.");
        matched = true;
      }
    });

    return matched;
  }

  // ---------------------------------------------------------
  // SUBMIT FORM AND REQUEST PREDICTION
  // ---------------------------------------------------------

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    clearAllErrors();

    const payload = collectPayload();
    const validationErrors = validate(payload);

    if (validationErrors.length > 0) {
      validationErrors.forEach(([input, message]) => {
        setFieldError(input, message);
      });

      validationErrors[0][0]?.focus?.();

      return;
    }

    const apiPayload = createApiPayload(payload);

    setSubmitting(true);
    showState("loading");

    try {
      console.log("Sending request:", apiPayload);

      const response = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(apiPayload),
      });

      if (response.status === 422) {
        const body = await response.json().catch(() => null);

        const matched =
          body && applyServerValidationErrors(body.detail);

        renderError(
          "Check your inputs",
          matched
            ? "Some fields were rejected. Check the marked fields in the form."
            : "The server rejected the submitted data. Please review your entries."
        );

        return;
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null);

        const message =
          body && typeof body.detail === "string"
            ? body.detail
            : `The server returned status ${response.status}.`;

        renderError("Prediction failed", message);

        return;
      }

      const data = await response.json();

      console.log("Prediction response:", data);

      const score = data.predicted_mental_health_score;

      if (typeof score !== "number" || !Number.isFinite(score)) {
        renderError(
          "Unexpected response",
          "The server response did not contain a valid prediction score."
        );

        return;
      }

      renderResult(score);

    } catch (error) {
      console.error("Request failed:", error);

      renderError(
        "Can't reach the server",
        `Could not connect to ${API_BASE}. Check that your FastAPI server is running on port 2200.`
      );

    } finally {
      setSubmitting(false);
    }
  });

  // ---------------------------------------------------------
  // CLEAR FIELD ERRORS WHEN USER EDITS
  // ---------------------------------------------------------

  form.querySelectorAll("input, select").forEach((input) => {
    input.addEventListener("input", () => {
      clearFieldError(input);
    });

    input.addEventListener("change", () => {
      clearFieldError(input);
    });
  });

  // ---------------------------------------------------------
  // RUN ANOTHER READ: RESET FORM
  // ---------------------------------------------------------

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      form.reset();

      clearAllErrors();

      if (stressHiddenInput) {
        stressHiddenInput.value = "";
      }

      if (segGroup) {
        segGroup.querySelectorAll(".seg-btn").forEach((button) => {
          button.classList.remove("active");
        });
      }

      showState("idle");

      console.log("Form reset. Ready for a new prediction.");
    });
  }

  // ---------------------------------------------------------
  // TRY AGAIN: RESUBMIT CURRENT FORM VALUES
  // ---------------------------------------------------------

  if (errorRetryBtn) {
    errorRetryBtn.addEventListener("click", () => {
      clearAllErrors();

      showState("idle");

      // Re-run validation and submit the current form values.
      form.requestSubmit();
    });
  }

})();
