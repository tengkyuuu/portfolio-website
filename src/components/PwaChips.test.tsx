import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PwaChips } from "./PwaChips";

it("renders nothing until there is an install prompt to show", () => {
  // An empty bottom-anchored container that later grows a chip moves its
  // top edge, which Lighthouse scored as a 0.22 layout shift on load.
  const { container } = render(<PwaChips />);
  expect(container).toBeEmptyDOMElement();
});
