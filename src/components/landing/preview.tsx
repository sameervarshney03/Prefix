"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { exampleWorkload } from "@/features/workloads/schema";
import { models } from "@/features/pricing/catalog";
import { calculateCost } from "@/lib/calculations/cost";
import { money } from "@/lib/formatting/money";
export function Preview() {
  const [requests, setRequests] = useState(40000);
  const reduce = useReducedMotion();
  const costs = models.map(
    (model) =>
      calculateCost({ ...exampleWorkload(), requests, modelId: model.id })
        .monthly,
  );
  return (
    <motion.div
      className="preview"
      initial={false}
      animate={{ opacity: 1 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
    >
      <div className="preview-heading">
        <span className="eyebrow">A LITTLE PERSPECTIVE</span>
        <span className="pill">Example data</span>
      </div>
      <div className="preview-total">
        <span>Same volume. Different price.</span>
        <strong>
          {money(costs[0] - costs[1])}
          <ArrowDownRight size={32} />
        </strong>
        <span>monthly price difference</span>
      </div>
      <div className="comparison">
        <div>
          <span>Sonnet 4.6</span>
          <b>{money(costs[0])}</b>
        </div>
        <div className="bar">
          <i style={{ width: "100%" }} />
        </div>
        <div>
          <span>Haiku 4.5</span>
          <b>{money(costs[1])}</b>
        </div>
        <div className="bar green">
          <i style={{ width: `${(costs[1] / costs[0]) * 100}%` }} />
        </div>
      </div>
      <label className="preview-slider" htmlFor="preview-volume">
        Monthly requests <b>{requests.toLocaleString("en-US")}</b>
      </label>
      <input
        id="preview-volume"
        type="range"
        min="1000"
        max="100000"
        step="1000"
        value={requests}
        onChange={(e) => setRequests(Number(e.target.value))}
      />
      <p className="fine">
        1,500 input + 400 output tokens per request. Price comparison only;
        equivalent quality is not assumed.
      </p>
      <a className="text-link" href="#methodology">
        See the math <ArrowUpRight size={15} />
      </a>
    </motion.div>
  );
}
export function ExampleLink() {
  return (
    <a
      className="button secondary"
      href="#calculator"
      onClick={() => window.dispatchEvent(new Event("prefix:example"))}
    >
      Try an example <ArrowUpRight size={16} />
    </a>
  );
}
