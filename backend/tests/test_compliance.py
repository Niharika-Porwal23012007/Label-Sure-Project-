import unittest
from backend.app.compliance_engine import (
    compute_complaint_severity,
    evaluate_lmpc_rules,
    parse_mrp_value,
    parse_net_quantity_si,
)


class ComplianceEngineTests(unittest.TestCase):
    def test_parse_mrp_requires_inclusive_phrase(self) -> None:
        ok = parse_mrp_value("MRP ₹45.00 (incl. of all taxes)")
        self.assertTrue(ok["valid"])
        self.assertEqual(ok["amount"], 45.0)
        self.assertTrue(ok["has_inclusive_phrase"])

        missing_phrase = parse_mrp_value("MRP ₹45.00")
        self.assertTrue(missing_phrase["valid"])
        self.assertFalse(missing_phrase["has_inclusive_phrase"])

    def test_parse_si_net_quantity_and_lmpc_pass(self) -> None:
        si = parse_net_quantity_si("Net Quantity: 250 g")
        self.assertTrue(si["valid"])
        self.assertTrue(si["is_si"])

        fields = [
            {"fieldKey": "product_name", "rawValue": "Spiced Masala Chai", "confidence": 0.95},
            {"fieldKey": "net_quantity", "rawValue": "250 g", "confidence": 0.94},
            {"fieldKey": "mrp", "rawValue": "MRP ₹150.00 (inclusive of all taxes)", "confidence": 0.96},
            {"fieldKey": "date_mfd", "rawValue": "MFD 10/2026", "confidence": 0.91},
            {"fieldKey": "manufacturer_details", "rawValue": "Cartel Foods Pvt Ltd, Indore", "confidence": 0.9},
            {"fieldKey": "consumer_care", "rawValue": "care@cartelfoods.in", "confidence": 0.89},
            {"fieldKey": "fssai_license", "rawValue": "FSSAI Lic No 10012022000189", "confidence": 0.93},
            {"fieldKey": "ingredients", "rawValue": "Tea leaves, cardamom, ginger", "confidence": 0.9},
        ]
        res = evaluate_lmpc_rules(fields, origin="domestic", category="packaged_food")
        self.assertEqual(res["overallStatus"], "PASS")
        self.assertEqual(res["summary"]["failed"], 0)

    def test_complaint_severity_overcharge(self) -> None:
        sev, overcharge = compute_complaint_severity("overcharging_mrp", printed_mrp=40.0, charged_price=55.0)
        self.assertEqual(sev, "critical")
        self.assertEqual(overcharge, 15.0)


if __name__ == "__main__":
    unittest.main()
