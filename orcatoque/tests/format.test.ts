import { describe, expect, it } from "vitest";
import { brandText, date, errorText, lineTotal, onBrand, parseDecimal, parseMoney, showPhone, totals, toWhatsapp, whatsappLink } from "../src/lib/format";

describe("dinheiro e números", () => {
  it.each([["1.234,56", 123456], ["1234.5", 123450], ["1.234", 123400], ["R$ 89,9", 8990], ["0", 0]])("%s", (t, c) =>
    expect(parseMoney(t)).toBe(c));
  it.each(["", "abc", "-5", "1,2,3"])("recusa %j", (t) => expect(parseDecimal(t)).toBeNull());
  it("arredonda a linha como o banco", () => {
    expect(lineTotal(1.5, 333)).toBe(500);
    expect(lineTotal(1.005, 1000)).toBe(1005);
  });
  it("desconto", () => {
    const l = [{ quantity: 2, unit_price_cents: 5000 }];
    expect(totals(l, "percent", 1000)).toEqual({ subtotal: 10000, discount: 1000, total: 9000 });
    expect(totals(l, "amount", 99999).total).toBe(0);
    expect(totals(l, "none", 500).total).toBe(10000);
  });
});
describe("telefone, data, cor e erro", () => {
  it("telefone", () => {
    expect(toWhatsapp("(91) 98888-7777")).toBe("5591988887777");
    expect(toWhatsapp("+55 91 98888-7777")).toBe("5591988887777");
    expect(toWhatsapp("")).toBe("");
    expect(toWhatsapp("123")).toBeNull();
    expect(showPhone("5591988887777")).toBe("(91) 98888-7777");
  });
  it("data não muda de dia por fuso", () => expect(date("2026-12-01")).toBe("01/12/2026"));
  it("codifica a mensagem", () => expect(whatsappLink(null, "a&b")).toBe("https://wa.me/?text=a%26b"));
  it("contraste", () => {
    expect(onBrand("#ffff00")).toBe("#111111");
    expect(onBrand("#14532d")).toBe("#ffffff");
    expect(brandText("#ffff00")).toBe("#111111");
  });
  it("erro conhecido e desconhecido", () => {
    expect(errorText({ message: "NO_ITEMS" })).toMatch(/item/);
    expect(errorText(new Error("xyz"))).toMatch(/Não deu certo/);
  });
});
