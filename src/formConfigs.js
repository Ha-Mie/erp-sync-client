export const formConfigs = {
  "Customer": {
    sections: [
      {
        title: "Customer Details",
        fields: [
          { name: "customer_name", label: "Customer Name", type: "Data", required: true },
          { name: "customer_type", label: "Customer Type", type: "Select", options: "Company\nIndividual", required: true },
          { name: "customer_group", label: "Customer Group", type: "Link", options: "Customer Group", required: true },
          { name: "territory", label: "Territory", type: "Link", options: "Territory", required: true }
        ]
      },
      {
        title: "Contact Info",
        fields: [
          { name: "email_id", label: "Email Address", type: "Data", required: false },
          { name: "mobile_no", label: "Mobile Number", type: "Data", required: false },
          { name: "customer_primary_address", label: "Primary Address", type: "Data", required: true }
        ]
      }
    ]
  },

  "Supplier": {
    sections: [
      {
        title: "Supplier Details",
        fields: [
          { name: "supplier_name", label: "Supplier Name", type: "Data", required: true },
          { name: "supplier_group", label: "Supplier Group", type: "Link", options: "Supplier Group", required: true },
          { name: "supplier_type", label: "Supplier Type", type: "Select", options: "Company\nIndividual", required: true },
          { name: "country", label: "Country", type: "Link", options: "Country", required: false }
        ]
      }
    ]
  },

  "Item": {
    sections: [
      {
        title: "Basic Information",
        fields: [
          { name: "item_code", label: "Item Code", type: "Data", required: true },
          { name: "item_name", label: "Item Name", type: "Data", required: false },
          { name: "item_group", label: "Item Group", type: "Link", options: "Item Group", required: true },
          { name: "stock_uom", label: "Default UOM", type: "Link", options: "UOM", required: true },
          { name: "is_stock_item", label: "Maintain Stock", type: "Check", default: 0 }
          
        ]
      },
      {
        title: "Pricing",
        fields: [
          { name: "standard_rate", label: "Selling Rate", type: "Currency", required: false },
          { name: "valuation_rate", label: "Valuation Rate", type: "Currency", required: false },
          { name: "description", label: "Description", type: "Text", required: false }
        ]
      },
      {
        title: "Serial Nos and Batches",
        fields: [
          { name: "has_batch_no", label: "Has Batch No", type: "Check", default: 0 }
        ]

      }
    ]
  },

  // --- QUOTATION & SALES ORDER ---
  "Quotation": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Customer Info",
            fields: [
              { name: "quotation_to", label: "Quotation To", type: "Select", options: "Customer", default: "Customer", required: true },
              { name: "party_name", label: "Customer", type: "Link", options: "Customer", required: true },
              { name: "transaction_date", label: "Date", type: "Date", default: "Today", required: true },
              { name: "valid_till", label: "Valid Till", type: "Date", default: "Today", required: false },
              
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "selling_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Selling", filters: { selling: 1 } },
            ]
          },
          {
            title: "Items",
            fields: [
              { name: "items", label: "Items", type: "Table", options: "Quotation Item", required: true },
              { name: "custom_remarks", label: "Remarks", type: "Text", required: true }
            ]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Payment Terms",
            fields: [
              { name: "payment_terms_template", label: "Payment Terms Template", type: "Link", options: "Payment Terms Template", required: true }
            ]
          },
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: false },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      },
      {
        name: "more_info",
        label: "More Info",
        sections: [
          {
            title: "Additional Details",
            fields: [
              { name: "company", label: "Company", type: "Link", options: "Company", required: true },
              { name: "territory", label: "Territory", type: "Link", options: "Territory", required: false }
            ]
          }
        ]
      }
    ]
  },

  "Sales Order": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Order Details",
            fields: [
              { name: "customer", label: "Customer", type: "Link", options: "Customer", required: true },
              { name: "transaction_date", label: "Date", type: "Date", default: "Today", required: true },
              { name: "delivery_date", label: "Delivery Date", type: "Date", default: "Today", required: true },
              { name: "company", label: "Company", type: "Link", options: "Company", required: false }
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "selling_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Selling", filters: { selling: 1 } },
              { name: "set_warehouse", label: "Set Source Warehouse", type: "Link", options: "Warehouse", required: true}
            ]
          },
          {
            title: "Items",
            fields: [
              { name: "items", label: "Items Grid", type: "Table", options: "Sales Order Item", required: true },
              { name: "custom_remarks", label: "Remarks", type: "Text", required: true }
            ]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Payment Terms",
            fields: [
              { name: "payment_terms_template", label: "Payment Terms Template", type: "Link", options: "Payment Terms Template", required: false }
            ]
          },
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: true },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      },
    ]
  },

  // --- PURCHASING ---
  "Purchase Order": {
    sections: [
      {
        title: "Supplier Info",
        fields: [
          { name: "supplier", label: "Supplier", type: "Link", options: "Supplier", required: true },
          { name: "transaction_date", label: "Date", type: "Date", default: "Today", required: true },
          { name: "schedule_date", label: "Required By", type: "Date", required: true },
          { name: "company", label: "Company", type: "Link", options: "Company", required: false }
        ]
      },
      {
        title: "Currency and Price List",
        fields: [
          { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
          { name: "buying_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Buying", filters: { buying: 1 } },
          { name: "set_warehouse", label: "Set Source Warehouse", type: "Link", options: "Warehouse", required: true}
        ]
      },
      {
        title: "Items",
        fields: [{ name: "items", label: "Items Grid", type: "Table", options: "Purchase Order Item", required: true }]
      }
    ]
  },

  "Purchase Receipt": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Receipt Details",
            fields: [
              { name: "supplier", label: "Supplier", type: "Link", options: "Supplier", required: true },
              { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
              { name: "posting_time", label: "Posting Time", type: "Time", default: "Now", required: false },
              { name: "company", label: "Company", type: "Link", options: "Company", required: false }
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "buying_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Buying", filters: { buying: 1 } },
              { name: "set_warehouse", label: "Accepted Warehouse", type: "Link", options: "Warehouse", required: true}
            ]
          },
          {
            title: "Items (GRN)",
            fields: [{ name: "items", label: "Received Items", type: "Table", options: "Purchase Receipt Item", required: true }]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: false },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      }
    ]
  },

  // --- INVOICES & DELIVERY ---
  "Sales Invoice": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Invoice Details",
            fields: [
              { name: "customer", label: "Customer", type: "Link", options: "Customer", required: true },
              { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
              { name: "due_date", label: "Due Date", type: "Date", default: "Today", required: false },
              { name: "company", label: "Company", type: "Link", options: "Company", required: false },
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "selling_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Selling", filters: { selling: 1 } },
            ]
          },
          {
            title: "Items",
            fields: [
              { name: "items", label: "Items Grid", type: "Table", options: "Sales Invoice Item", required: true },
              { name: "remarks", label: "Remarks", type: "Text", required: true }
            ]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Payment Terms",
            fields: [
              { name: "payment_terms_template", label: "Payment Terms Template", type: "Link", options: "Payment Terms Template", required: false }
            ]
          },
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: false },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      },
      {
        name: "more_info",
        label: "More Info",
        sections: [
          {
            title: "Accounting Details",
            fields: [
              { name: "debit_to", label: "Debit To (Receivable)", type: "Link", options: "Account", required: true, filters: { account_type: "Receivable" }},
            ]
          }
        ]
      }
    ]
  },

  "Purchase Invoice": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Invoice Details",
            fields: [
              { name: "supplier", label: "Supplier", type: "Link", options: "Supplier", required: true },
              { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
              { name: "due_date", label: "Due Date", type: "Date", required: false },
              { name: "posting_time", label: "Posting Time", type: "Time",  default: "Now", required: true },
              { name: "bill_no", label: "Supplier Invoice No", type: "Data", required: false }
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "buying_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Buying", filters: { buying: 1 } },
            ]
          },
          {
            title: "Items",
            fields: [{ name: "items", label: "Items Grid", type: "Table", options: "Purchase Invoice Item", required: true }]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Payment Terms",
            fields: [
              { name: "payment_terms_template", label: "Payment Terms Template", type: "Link", options: "Payment Terms Template", required: false }
            ]
          },
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: false },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      },
      {
        name: "more_info",
        label: "More Info",
        sections: [
          {
            title: "Accounting Details",
            fields: [
              { name: "credit_to", label: "Credit To (Payable)", type: "Link", options: "Account", required: true, filters: { account_type: "Payable" }},
              { name: "company", label: "Company", type: "Link", options: "Company", required: false }
            ]
          }
        ]
      }
    ]
  },

  "Delivery Note": {
    tabs: [
      {
        name: "details",
        label: "Details",
        sections: [
          {
            title: "Delivery Details",
            fields: [
              { name: "customer", label: "Customer", type: "Link", options: "Customer", required: true },
              { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
              { name: "posting_time", label: "Posting Time", type: "Time",  default: "Now", required: true },
              { name: "company", label: "Company", type: "Link", options: "Company", required: false }
            ]
          },
          {
            title: "Currency and Price List",
            fields: [
              { name: "currency", label: "Currency", type: "Link", options: "Currency", required: true },
              { name: "selling_price_list", label: "Price List", type: "Link", options: "Price List", required: true, default: "Standard Selling", filters: { selling: 1 } },
              { name: "set_warehouse", label: "Set Source Warehouse", type: "Link", options: "Warehouse", required: true}
            ]
          },
          {
            title: "Items",
            fields: [
              { name: "items", label: "Items Grid", type: "Table", options: "Delivery Note Item", required: true }
            ]
          }
        ]
      },
      {
        name: "terms",
        label: "Terms",
        sections: [
          {
            title: "Terms and Conditions",
            fields: [
              { name: "tc_name", label: "Terms", type: "Link", options: "Terms and Conditions", required: false },
              { name: "terms", label: "Terms and Conditions Details", type: "Text", required: false }
            ]
          }
        ]
      },
    ]
  },

  // --- ACCOUNTING ---
  "Payment Entry": {
    sections: [
      {
        title: "Payment Details / Accounts",
        fields: [
          { name: "company", label: "Company", type: "Link", options: "Company", required: false },
          { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
          { name: "payment_type", label: "Payment Type", type: "Select", options: "Receive\nPay\nInternal Transfer", required: true },
          { name: "party_type", label: "Party Type", type: "Select", options: "Customer\nEmployee\nSupplier", required: false },
          { name: "party", label: "Party", type: "Link", options: "", required: false },
          { name: "paid_from", label: "Account Paid From", type: "Link", options: "Account", required: true },
          { name: "paid_to", label: "Account Paid To", type: "Link", options: "Account", required: true },
        ]
      },
      {
        title: "Amounts / Transaction IDs",
        fields: [
          { name: "paid_amount", label: "Paid Amount", type: "Currency", default: "0.00", required: true },
          { name: "received_amount", label: "Received Amount", type: "Currency", default: "0.00", required: true },
          { name: "reference_no", label: "Cheque/Ref. No", type: "Data", required: true },
          { name: "reference_date", label: "Cheque/Ref. Date", type: "Date", default: "Today", required: true },
        ]
      },
      // {
      //   title: "References",
      //   fields: [
      //     { name: "references", label: "Payment References", type: "Table", options: "Payment Entry Reference", required: false }
      //   ]
      // }
    ]
  },

  "Journal Entry": {
    sections: [
      {
        title: "Journal Details",
        fields: [
          { 
            name: "voucher_type", 
            label: "Voucher Type", 
            type: "Select", 
            options: "Journal Entry\nInter Company Journal Entry\nBank Entry\nCash Entry\nCredit Card Entry\nDebit Note\nCredit Note\nContra Entry\nExcise Entry\nWrite Off Entry\nOpening Entry\nDepreciation Entry\nExchange Rate Revaluation\nExchange Gain Or Loss\nDeferred Revenue\nDeferred Expense", 
            required: true,
            default: "Journal Entry"
          },
          { name: "posting_date", label: "Posting Date", type: "Date", default: "Today", required: true },
          { name: "company", label: "Company", type: "Link", options: "Company", required: true },
          { name: "multi_currency", label: "Multi Currency", type: "Check", default: 0 },
        ]
      },
      {
        title: "Accounts",
        fields: [{ name: "accounts", label: "Account Entries", type: "Table", options: "Journal Entry Account", required: true }]
      },
      { title: "",
        fields: [
          { name: "cheque_no", label: "Reference Number", type: "Data", required: false },
          { name: "cheque_date", label: "Reference Date", type: "Date", required: false },
          { name: "user_remark", label: "User Remark", type: "Data", required: false }
        ]
      }
    ]
  }
};
