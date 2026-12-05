import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { emptyPerson, PersonFieldsEditor } from "@/components/app/person-fields";

describe("PersonFieldsEditor API enum fields", () => {
  it("submits exact country and governorate enum values", () => {
    const onChange = vi.fn();

    render(<PersonFieldsEditor value={emptyPerson()} onChange={onChange} errors={{}} />);

    const country = screen.getByLabelText(/Country/);
    expect(screen.getByRole("option", { name: "United States" })).toHaveValue("UnitedStates");
    fireEvent.change(country, { target: { value: "UnitedStates" } });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ country: "UnitedStates" }));

    const governorate = screen.getByLabelText("Governorate");
    expect(screen.getByRole("option", { name: "Kafr El Sheikh" })).toHaveValue("KafrElSheikh");
    fireEvent.change(governorate, { target: { value: "KafrElSheikh" } });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ governorate: "KafrElSheikh" }),
    );
  });
});
