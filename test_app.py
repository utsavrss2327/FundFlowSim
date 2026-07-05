import unittest
import json
from app import app

class FundFlowSimTest(unittest.TestCase):
    def setUp(self):
        self.app = app.test_client()
        self.app.testing = True

    def test_calculate_api(self):
        payload = {
            "item_cost": 100000,
            "loan_interest_rate": 12,
            "mutual_fund_return": 15,
            "tenure_months": 12,
            "down_payment": 0
        }
        response = self.app.post('/api/calculate', 
                                 data=json.dumps(payload),
                                 content_type='application/json')
        self.assertEqual(response.status_code, 200)
        
        data = json.loads(response.data)
        self.assertEqual(data['verdict'], 'Profit')
        self.assertGreater(data['net_result'], 0)
        self.assertEqual(data['emi'], 8884.88)

if __name__ == '__main__':
    unittest.main()
