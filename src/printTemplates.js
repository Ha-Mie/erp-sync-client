export const printTemplates = {
  "Sales Invoice": `
    <style>
      body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; margin: 0; padding: 0; }
      .print-container { width: 100%; max-width: 800px; margin: 0 auto; padding: 20px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 20px; }
      .header h1 { margin: 0; font-size: 28px; color: #1a202c; }
      .header h2 { margin: 0; font-size: 18px; color: #718096; font-weight: normal; }
      .details { display: flex; justify-content: space-between; margin-bottom: 30px; }
      .details div { line-height: 1.6; }
      .details strong { color: #2d3748; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
      th { background: #f7fafc; border-bottom: 2px solid #e2e8f0; padding: 12px; text-align: left; font-size: 13px; text-transform: uppercase; color: #4a5568; }
      td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
      .text-right { text-align: right; }
      .totals { width: 300px; float: right; }
      .totals-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e2e8f0; }
      .grand-total { font-size: 18px; font-weight: bold; color: #1a202c; border-bottom: none; border-top: 2px solid #333; margin-top: 10px; padding-top: 10px; }
      .footer { clear: both; margin-top: 80px; text-align: center; font-size: 12px; color: #a0aec0; border-top: 1px solid #e2e8f0; padding-top: 20px; }
    </style>

    <div class="print-container">
      <div class="header">
        <div>
          <h1>{{ doc.company or 'Company Name' }}</h1>
          <h2>Sales Invoice</h2>
        </div>
        <div style="text-align: right;">
          <h2>INVOICE</h2>
          <p><strong>{{ doc.name or 'DRAFT' }}</strong></p>
        </div>
      </div>

      <div class="details">
        <div>
          <strong>Customer:</strong><br>
          {{ doc.customer_name or doc.customer }}<br>
          {{ doc.address_display or '' }}
        </div>
        <div style="text-align: right;">
          <strong>Date:</strong> {{ doc.posting_date }}<br>
          <strong>Due Date:</strong> {{ doc.due_date or doc.posting_date }}<br>
          <strong>Currency:</strong> {{ doc.currency or 'UGX' }}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th class="text-right">Qty</th>
            <th class="text-right">Rate</th>
            <th class="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {% for item in doc.items %}
          <tr>
            <td>{{ item.item_name or item.item_code }}</td>
            <td class="text-right">{{ item.qty }}</td>
            <td class="text-right">{{ item.rate }}</td>
            <td class="text-right">{{ item.amount }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>

      <div class="totals">
        <div class="totals-row">
          <span>Subtotal:</span>
          <span>{{ doc.total or doc.grand_total }}</span>
        </div>
        <div class="totals-row grand-total">
          <span>Grand Total:</span>
          <span>{{ doc.grand_total }}</span>
        </div>
      </div>

      <div class="footer">
        Thank you for your business!
      </div>
    </div>
  `,

  "Journal Entry": `
    <style>
      body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; margin: 0; padding: 0; }
      .print-container { width: 100%; max-width: 800px; margin: 0 auto; padding: 20px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #333; padding-bottom: 20px; margin-bottom: 20px; }
      .header h1 { margin: 0; font-size: 28px; color: #1a202c; }
      .header h2 { margin: 0; font-size: 18px; color: #718096; font-weight: normal; }
      .details { display: flex; justify-content: space-between; margin-bottom: 30px; }
      .details strong { color: #2d3748; }
      table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
      th { background: #f7fafc; border-bottom: 2px solid #e2e8f0; padding: 12px; text-align: left; font-size: 13px; text-transform: uppercase; color: #4a5568; }
      td { padding: 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
      .text-right { text-align: right; }
      .footer { margin-top: 80px; text-align: center; font-size: 12px; color: #a0aec0; border-top: 1px solid #e2e8f0; padding-top: 20px; }
    </style>

    <div class="print-container">
      <div class="header">
        <div>
          <h1>{{ doc.company or 'Company Name' }}</h1>
          <h2>Journal Entry</h2>
        </div>
        <div style="text-align: right;">
          <h2>JOURNAL ENTRY</h2>
          <p><strong>{{ doc.name or 'DRAFT' }}</strong></p>
        </div>
      </div>

      <div class="details">
        <div>
          <strong>Posting Date:</strong> {{ doc.posting_date }}<br>
          <strong>Voucher Type:</strong> {{ doc.voucher_type }}<br>
        </div>
        <div style="text-align: right;">
          <strong>User Remark:</strong> {{ doc.user_remark or 'N/A' }}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Account</th>
            <th>Party</th>
            <th class="text-right">Debit</th>
            <th class="text-right">Credit</th>
          </tr>
        </thead>
        <tbody>
          {% for row in doc.accounts %}
          <tr>
            <td>{{ row.account }}</td>
            <td>{{ row.party or '-' }}</td>
            <td class="text-right">{{ row.debit_in_account_currency or '' }}</td>
            <td class="text-right">{{ row.credit_in_account_currency or '' }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>

      <div class="footer">
        Generated by ERPNext SyncFlow
      </div>
    </div>
  `,

  "Quotation": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');

      * {
        font-family: "PT Serif", "Times New Roman", Times, serif !important;
      }

      @media print {
        body, .print-format, .print-format * {
          font-family: "PT Serif", "Times New Roman", Times, serif !important;
        }
      }

      body { padding-bottom: 40px; }
      html body table, html body thead, html body tbody, html body tr, html body td, html body th, html body div, html body p, html body ol, html body ul, html body li {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      tbody tr, tbody td { height: auto !important; }
      thead { display: table-row-group; } 
      tbody td { vertical-align: top; }
      
      .item-desc p, .item-desc ul, .item-desc ol { margin: 0 0 2px 0; }
      .item-desc ul, .item-desc ol { padding-left: 18px; }
      .terms-box p, .terms-box ol, .terms-box ul { margin: 0 0 4px 0; }
      .terms-box ol, .terms-box ul { padding-left: 18px; }
    </style>

    <!-- Header Section -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
            <td style="width: 50%; vertical-align: top;">
                <img src="/Future.jpg" alt="Logo" style="height: 100px; width: 150px; max-width: 200px;">
            </td>
            <td style="width: 50%; vertical-align: top;">
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="border: none; padding: 8px; text-align: end; font-size: 35px; font-weight: bold; line-height: 0.5;">
                            Quotation
                        </td>
                    </tr>
                </table>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="width: 33%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">TIN</td>
                        <td style="width: 34%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">Date</td>
                        <td style="width: 33%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">Quotation No.</td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid black; font-size: 11px; text-align: end;">1014305606</td>
                        <td style="border: 1px solid black; font-size: 11px; text-align: end;">{{ frappe.utils.format_date(doc.transaction_date, "dd/mm/yy") }}</td>
                        <td style="border: 1px solid black; font-size: 11px; text-align: end;">{{ doc.name }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- Bank and Customer Details Section -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
        <tr>
            <td style="width: 47%; vertical-align: top;">
                <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                    <tr>
                        <td style="border: 1px solid black; line-height: 1;">
                            {% if doc.currency == "UGX" %}
                                Diamond Trust Bank: 0132209001
                            {% elif doc.currency == "USD" %}
                                Diamond Trust Bank: 0132209002
                            {% endif %}
                        </td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid black; line-height: 1;">
                            {% if doc.currency == "UGX" %}
                                Airtel Merchant Code: 1184504
                            {% elif doc.currency == "USD" %}
                                NAKIVUBO BRANCH (#192147)
                            {% endif %}
                        </td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid black; padding: 8px; line-height: 1;">
                            {% if doc.currency == "UGX" %}
                                Equity Bank: 1044201510755
                            {% elif doc.currency == "USD" %}
                                Swift Code: DTKEUGKA
                            {% endif %}
                        </td>
                    </tr>
                </table>
            </td>
            <td style="width: 58%; vertical-align: top;">
                <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                    <tr>
                        <td style="padding: 8px; text-align: end; line-height: 1;">Customer :</td>
                        <td style="padding: 8px; text-align: end; line-height: 1;">{{ doc.customer_name }}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; text-align: end; line-height: 1;">Payment Terms :</td>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">
                            {% if doc.payment_schedule and doc.payment_schedule.length > 0 %}
                                <p>{{ doc.payment_schedule[0].payment_term }}</p>
                            {% endif %}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">Valid Till :</td>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">{{ frappe.format_date(doc.valid_till) }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- Item Table -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 20px; table-layout: fixed;">
        <colgroup>
            <col style="width: 4%;"><col style="width: 43%;"><col style="width: 7%;"><col style="width: 7%;"><col style="width: 15%;"><col style="width: 16%;"><col style="width: 8%;">
        </colgroup>
        <thead>
            <tr>
                <th style="border: 1px solid grey; padding: 8px; text-align: center; background-color: #444040; color: white; font-size: 11px;">#</th>
                <th style="border: 1px solid grey; padding: 8px; text-align: left; background-color: #444040; color: white; font-size: 11px;">Item & Description</th>
                <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px;">Qty</th>
                <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px;">UOM</th>
                <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px; white-space: nowrap;">Rate ({{ doc.currency }}) </th>
                <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px; white-space: nowrap;">Amount ({{ doc.currency }}) </th>
                <th style="border: 1px solid grey; padding: 8px; text-align: center; background-color: #444040; color: white; font-size: 11px;">Rep</th>
            </tr>
        </thead>
    </table>

    {% for item in doc.items %}
    <div style="width: 100%; color: black;">
        <div style="float: right; width: 8%; text-align: center; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.custom_sales_person or "" }}</div>
        <div style="float: right; width: 16%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ frappe.utils.fmt_money(item.amount) }}</div>
        <div style="float: right; width: 15%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ frappe.utils.fmt_money(item.rate) }}</div>
        <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.uom }}</div>
        <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.qty }}</div>
        <div style="float: left; width: 4%; text-align: center; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ loop.index }}</div>
        
        {% set desc = (item.description or "") | replace("<p><br></p>", "") | replace("<p></p>", "") | replace("<div><br></div>", "") | replace("&nbsp;", " ") %}
        
        <div style="width: 100%; color: black; overflow: hidden; margin-bottom: 6px;">
            <div style="padding-left: 4%; padding-right: 53%; font-size: 12px;">
                <div class="item-desc" style="padding-left: 10px;">
                    {% if item.image %}
                        <img src="https://future.m.frappe.cloud{{ item.image }}" onerror="this.style.display='none'" style="float: left; width: 60px; margin-right: 10px;">
                    {% endif %}
                    <b>{{ item.item_code }}</b><br>
                    {{ desc | safe }}
                </div>
            </div>
            <div style="clear: both;"></div>
        </div>
    </div>
    {% endfor %}

    <!-- Subtotal and Total -->
    <div style="text-align: end; width: 100%; font-size: 11px; padding: 0 11px;">
        <p style="margin: 20px 0; padding-right: 10px;">Sub Total: <span style="padding-left: 20px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc.total) }}</span></p>
        <p style="margin: 20px 0; padding-right: 10px; font-weight: bold;">Total: <span style="padding-left: 20px; font-weight: bold;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc.total) }}</span></p>
    </div>

    <!-- Terms -->
    <div style="font-size: 11px; margin-top: 15px;">
        <div style="font-weight: bold; padding: 8px 0;">Terms</div>
        <div class="terms-box">{{ doc.terms | safe }}</div>
    </div>

    <!-- Footer Contact Info -->
    <div style="position: fixed; bottom: 0; left: 0; right: 0; font-size: 11px; font-weight: bold;">
        <table style="width: 100%; border-collapse: collapse;">
            <tr>
                <td style="width: 50%;">Email: sales@future-medicals.com</td>
                <td style="width: 50%;">Contact: +256 776 999379 / +256 703 966684</td>
            </tr>
        </table>
    </div>
  `
};