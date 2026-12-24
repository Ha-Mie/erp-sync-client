export const printTemplates = {
  "Sales Invoice": `
    <style>
      @import url("https://fonts.googleapis.com/css2?family=PT+Serif:wght@400;700&family=Inter:wght@600&display=swap");

      @page { size: A4; margin: 15mm; }
      html, body { min-height: 297mm; }

      body { padding-bottom: 35mm; }

      * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }

      @media print {
        body, .print-format, .print-format * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
      }

      .head { display: flex; justify-content: space-between; align-items: flex-start; }
      .head .logo img { height: 27mm; }
      .head .right { width: 115mm; }
      .head h1 { margin: 0 0 4mm; text-align: right; font-size: 30px; font-weight: 400; }

      table.meta { width: 100%; border-collapse: collapse; }
      table.meta th, table.meta td { border: 1px solid #bbb; padding: 3mm 2mm; text-align: center; font-size: 12px; font-weight: 400; color: #000; background: #fff; }

      .wht { margin: 8mm 0 6mm; }
      .wht img { height: 22mm; }

      .parties { display: flex; justify-content: space-between; margin: 6mm 0 8mm; }
      .parties .box { width: 48%; }
      .parties b { display: block; font-size: 13px; }
      .parties .ship { text-align: left; padding-left: 40mm; }

      table.items { width: 100%; border-collapse: collapse; }
      table.items thead { display: table-header-group; }
      table.items tr { break-inside: avoid; page-break-inside: avoid; }
      table.items th { font-family: Inter, sans-serif; font-size: 11px; font-weight: 600; border: 1px solid #000; padding: 10px; text-align: left; color: #000; background: #fff; }
      table.items td { font-size: 10px; padding: 10px; text-align: left; vertical-align: top; border-left: 1px solid #bbb; border-right: 1px solid #bbb; }
      table.items tbody tr:last-child td { border-bottom: 1px solid #bbb; }
      .items-rule { border-top: 1px solid #000; margin: 3mm 0 0; }

      .summary { display: flex; justify-content: space-between; margin-top: 0mm; break-inside: avoid; page-break-inside: avoid; }
      .words { width: 58%; font-size: 13px; }
      .words b { display: block; }
      table.totals { width: 38%; border-collapse: collapse; font-size: 14px; }
      table.totals td { padding: 0.6mm 2mm; text-align: right; line-height: 1.25; }
      table.totals td.lbl { width: 50%; }

      .lower { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 6mm; break-inside: avoid; page-break-inside: avoid; }
      .due { border: 1px solid #000; padding: 2mm 3mm; font-size: 13px; }
      .due b { margin-right: 4mm; }
      .stamps { width: 55mm; position: relative; }
      .stamps img { width: 100%; display: block; }
      .stamps .stamp-date { position: absolute; top: 44%; left: 0; right: 0; text-align: center; color: #e00; font-weight: 700; font-size: 18px; letter-spacing: 3px; }

      .pay-footer { position: fixed; bottom: 0; left: 0; right: 0; height: 28mm; background: #fff; padding: 0 4mm; }
      .pay-footer h4 { text-align: center; margin: 0 0 1.5mm; font-size: 13px; font-weight: 700; }
      .pay-footer hr { border: 0; border-top: 1px solid #c00; margin: 0 0 2mm; }
      .pay-footer .row { display: flex; font-size: 10px; }
      .pay-footer .row > div { flex: 1; margin-right: 4mm; padding-right: 2mm; white-space: nowrap; }
      .pay-footer b { font-weight: 700; }
    </style>

    <div class="pay-footer">
      <h4>Payments can be made through the following channels:</h4>
      <hr>
      <div class="row">
        <div>
          &bull; <b>Diamond Trust Bank :</b>0132209001 <b>UGX</b><br>
          &nbsp;&nbsp;&nbsp;&nbsp;0132209002 <b>USD</b>
        </div>
        <div>&bull; <b>Equity Bank :</b> 1044201510755 <b>UGX</b></div>
        <div>&bull; <b>Airtel Merchant Code :</b>1184504</div>
      </div>
    </div>

    <div class="content">
      <div class="head">
        <div class="logo"><img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt=""></div>
        <div class="right">
          <h1>{{ 'Credit Note' if doc.is_return else 'Invoice' }}</h1>
          <table class="meta">
            <tr>
              <th>TIN</th><th>DATE</th><th>{{ 'Credit Note No' if doc.is_return else 'Invoice' }}</th><th>{{ 'Return Against' if doc.is_return else 'LPO No' }}</th>
            </tr>
            <tr>
              <td>{{ doc.company_tax_id or doc.tax_id or '1014305606' }}</td>
              <td>{{ frappe.utils.formatdate(doc.posting_date, "dd-mm-yyyy") }}</td>
              <td>{{ doc.name }}</td>
              <td>{{ doc.custom__return_against if doc.is_return else (doc.po_no or '') }}</td>
            </tr>
          </table>
        </div>
      </div>

      {% if doc.wht_image_data_url %}
      <div class="wht"><img src="{{ doc.wht_image_data_url }}" alt=""></div>
      {% endif %}

      <div class="parties">
        <div class="box">
          <b>Invoice To:</b>
          {{ doc.customer_name or doc.customer }}
        </div>
        <div class="box ship">
          <b>Ship To:</b>
          {{ doc.shipping_address_name or doc.customer_name or doc.customer }}
        </div>
      </div>

      <table class="items">
        <thead>
          <tr>
            <th style="width:6%">No</th>
            <th style="width:12%">Item Code</th>
            <th>Item Name</th>
            <th style="width:11%">Quantity</th>
            <th style="width:12%">Rate</th>
            <th style="width:13%">Amount</th>
            <th style="width:7%">Rep</th>
          </tr>
        </thead>
        <tbody>
          {% for item in doc.items %}
          <tr>
            <td style="line-height:0.50;">{{ loop.index }}</td>
            <td style="line-height:0.50;">{{ item.item_code }}</td>
            <td style="line-height:0.50;">{{ item.item_name or '' }}</td>
            <td style="line-height:0.50;">{{ item.qty }}</td>
            <td style="line-height:0.50;">{{ frappe.utils.fmt_money(item.rate) }}</td>
            <td style="line-height:0.50;">{{ frappe.utils.fmt_money(item.amount) }}</td>
            <td style="line-height:0.50;">{{ item.custom_sales_partner or '' }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>
      <div class="items-rule"></div>

      <div class="summary">
        <div class="words">
          <b>Total in words:</b>
          {{ frappe.utils.money_in_words(doc._computed_total or doc.total or 0, doc.currency) }}
        </div>
        <table class="totals">
          <tr><td class="lbl" style="line-height:1.25;">Subtotal:</td><td style="line-height:0.50;">{{ frappe.utils.fmt_money(doc._computed_total or doc.total or 0) }}</td></tr>
          <tr><td class="lbl" style="line-height:1.25;"><b>Total:</b></td><td style="line-height:0.50;">{{ frappe.utils.fmt_money(doc._computed_total or doc.total or 0) }}</td></tr>
          <tr><td class="lbl" style="line-height:1.25;">Balance Due:</td>
              <td style="line-height:1.25;">{{ frappe.utils.fmt_money(doc.outstanding_amount or doc._computed_total or doc.total or 0) }}</td></tr>
        </table>
      </div>

      <div class="lower">
        <div class="due"><b>Payment Due Date:</b>{{ frappe.utils.formatdate(doc.due_date, "dd-mm-yyyy") if doc.due_date else '' }}</div>
        {% if doc.stamp_image_data_url %}
        <div class="stamps">
          <img src="{{ doc.stamp_image_data_url }}" alt="">
          <div class="stamp-date">{{ frappe.utils.formatdate(doc.posting_date, "dd-mm-yyyy") }}</div>
        </div>
        {% endif %}
      </div>

      {% if doc.status == 'Paid' and doc.paid_image_data_url %}
      <div style="position:absolute; top:40mm; right:10mm; transform:rotate(-15deg); opacity:0.8;">
        <img src="{{ doc.paid_image_data_url }}" style="height:35mm;">
      </div>
      {% endif %}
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
                <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Logo" style="height: 100px; width: 150px; max-width: 200px;">    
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
                        <td style="border: 1px solid black; padding: 8px; line-height: 1;">
                            {% if doc.currency == "UGX" %}
                                Diamond Trust Bank: 0132209001
                            {% elif doc.currency == "USD" %}
                                Diamond Trust Bank: 0132209002
                            {% endif %}
                        </td>
                    </tr>
                    <tr>
                        <td style="border: 1px solid black; padding: 8px; line-height: 1;">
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
                        <td style="padding: 8px; text-align: end; line-height: 1;">{{ doc.party_name or doc.customer_name or doc.customer or '' }}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; text-align: end; line-height: 1;">Payment Terms :</td>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">
                            {% if doc.payment_terms_template %}
                                <p>{{ doc.payment_terms_template }}</p>
                            {% elif doc.payment_schedule and doc.payment_schedule.length > 0 %}
                                <p>{{ doc.payment_schedule[0].payment_term }}</p>
                            {% endif %}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">Valid Till :</td>
                        <td style="padding: 8px; text-align: end; line-height: 0.8;">{{ frappe.utils.format_date(doc.valid_till) if doc.valid_till else '' }}</td>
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
        <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.uom or '' }}</div>
        <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.qty }}</div>
        <div style="float: left; width: 4%; text-align: center; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ loop.index }}</div>
        
        {% set desc = (item.description or "") | replace("<p><br></p>", "") | replace("<p></p>", "") | replace("<div><br></div>", "") | replace("&nbsp;", " ") %}
        
        <div style="width: 100%; color: black; overflow: hidden; margin-bottom: 6px;">
            <div style="padding-left: 4%; padding-right: 53%; font-size: 12px;">
                <div class="item-desc" style="padding-left: 10px;">
                    {% if item.image_data_url %}
                        <img src="{{ item.image_data_url }}" style="float: left; width: 60px; margin-right: 10px;">
                    {% endif %}
                    <b>{{ item.item_code }}</b><br>
                    {% if desc %}{{ desc | safe }}{% endif %}
                </div>
            </div>
            <div style="clear: both;"></div>
        </div>
    </div>
    {% endfor %}

    <!-- Subtotal and Total -->
    <div style="text-align: end; width: 100%; font-size: 11px; padding: 0 11px;">
        <p style="margin: 20px 0; padding-right: 10px;">Sub Total: <span style="padding-left: 20px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total) }}</span></p>
        <p style="margin: 20px 0; padding-right: 10px; font-weight: bold;">Total: <span style="padding-left: 20px; font-weight: bold;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total) }}</span></p>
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
  `,

  "Sales Order": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');

      * {
        font-family: "PT Serif", "Times New Roman", Times, serif !important;
      }

      @media print {
        body, .print-format, .print-format * {
          font-family: "PT Serif", "Times New Roman", Times, serif !important;
        }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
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
      .ql-editor, .ql-editor.read-mode,
      td .ql-editor, .terms-box .ql-editor {
        height: auto !important;
        min-height: 0 !important;
        max-height: none !important;
        overflow: visible !important;
        padding: 0 !important;
      }
    </style>

    <!-- Header -->
    <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
      <tr>
        <td style="width: 50%; vertical-align: top;">
          <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Logo" style="height: 100px; width: 150px; max-width: 200px;">
        </td>
        <td style="width: 50%; vertical-align: top;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="border: none; padding: 8px; text-align: end; font-size: 35px; font-weight: bold; line-height: 0.5;">
                Sales Order
              </td>
            </tr>
          </table>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="width: 33%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">TIN</td>
              <td style="width: 34%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">Date</td>
              <td style="width: 33%; border: 1px solid black; padding: 8px; text-align: end; font-size: 11px; font-weight: bold; line-height: 0.5;">Sales No.</td>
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

    <!-- Bank + Order Info -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 15px;">
      <tr>
        <td style="width: 47%; vertical-align: top;">
          <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
            <tr>
              <td style="border: 1px solid black; padding: 8px; line-height: 1;">
                {% if doc.currency == "UGX" %}
                  Diamond Trust Bank: 0132209001
                {% elif doc.currency == "USD" %}
                  Diamond Trust Bank: 0132209002
                {% endif %}
              </td>
            </tr>
            <tr>
              <td style="border: 1px solid black; padding: 8px; line-height: 1;">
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
              <td style="padding: 8px; text-align: end; line-height: 1;">{{ doc.customer or doc.customer_name or '' }}</td>
            </tr>
            <tr>
              <td style="padding: 8px; text-align: end; line-height: 1;">Order Date :</td>
              <td style="padding: 8px; text-align: end; line-height: 1;">{{ frappe.utils.format_date(doc.transaction_date) if doc.transaction_date else '' }}</td>
            </tr>
            <tr>
              <td style="padding: 8px; text-align: end; line-height: 1;">Terms :</td>
              <td style="padding: 8px; text-align: end; line-height: 0.8;">
                {% if doc.payment_terms_template %}
                  <p>{{ doc.payment_terms_template }}</p>
                {% elif doc.payment_schedule and doc.payment_schedule.length > 0 %}
                  <p>{{ doc.payment_schedule[0].payment_term }}</p>
                {% else %}
                  <p>None</p>  
                {% endif %}
              </td>
            </tr>
            <tr>
              <td style="padding: 8px; text-align: end; line-height: 1;">Delivery Date :</td>
              <td style="padding: 8px; text-align: end; line-height: 1;">{{ frappe.utils.format_date(doc.delivery_date) if doc.delivery_date else '' }}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <!-- Item Table Header -->
    <table style="width: 100%; border-collapse: collapse; margin-top: 20px; table-layout: fixed;">
      <colgroup>
        <col style="width: 4%;"><col style="width: 50%;"><col style="width: 7%;"><col style="width: 7%;"><col style="width: 16%;"><col style="width: 16%;">
      </colgroup>
      <thead>
        <tr>
          <th style="border: 1px solid grey; padding: 8px; text-align: center; background-color: #444040; color: white; font-size: 11px;">#</th>
          <th style="border: 1px solid grey; padding: 8px; text-align: left; background-color: #444040; color: white; font-size: 11px;">Item & Description</th>
          <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px;">Qty</th>
          <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px;">UOM</th>
          <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px; white-space: nowrap;">Rate ({{ doc.currency }})</th>
          <th style="border: 1px solid grey; padding: 8px; text-align: end; background-color: #444040; color: white; font-size: 11px; white-space: nowrap;">Amount ({{ doc.currency }})</th>
        </tr>
      </thead>
    </table>

    {% for item in doc.items %}
    <div style="width: 100%; color: black; border-bottom: 1px solid #bbb; padding-bottom: 4px;">
      <div style="float: right; width: 16%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ frappe.utils.fmt_money(item.amount) }}</div>
      <div style="float: right; width: 16%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ frappe.utils.fmt_money(item.rate) }}</div>
      <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.uom or '' }}</div>
      <div style="float: right; width: 7%; text-align: end; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ item.qty }}</div>
      <div style="float: left; width: 4%; text-align: center; font-size: 11px; box-sizing: border-box; padding: 1px;">{{ loop.index }}</div>

      {% set desc = (item.description or "") | replace("<p><br></p>", "") | replace("<p></p>", "") | replace("<div><br></div>", "") | replace("&nbsp;", " ") %}

      <div style="width: 100%; color: black; overflow: hidden; margin-bottom: 6px;">
        <div style="padding-left: 4%; padding-right: 53%; font-size: 12px;">
          <div class="item-desc" style="padding-left: 10px;">
            {% if item.image_data_url %}
              <img src="{{ item.image_data_url }}" style="float: left; width: 60px; margin-right: 10px;">
            {% endif %}
            <b>{{ item.item_code }}</b><br>
            {% if desc %}{{ desc | safe }}{% endif %}
          </div>
        </div>
        <div style="clear: both;"></div>
      </div>
    </div>
    {% endfor %}

    <!-- Subtotal & Total -->
    <div style="text-align: end; width: 100%; font-size: 11px; padding: 0 11px;">
      <p style="margin: 20px 0; padding-right: 10px;">Sub Total: <span style="padding-left: 20px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total) }}</span></p>
      <p style="margin: 20px 0; padding-right: 10px; font-weight: bold;">Total: <span style="padding-left: 20px; font-weight: bold;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total) }}</span></p>
    </div>

    <!-- Terms -->
    <div style="font-size: 11px; margin-top: 15px;">
      <div style="font-weight: bold; padding: 8px 0;">Terms</div>
      <div class="terms-box">{{ doc.terms | safe }}</div>
    </div>

    <!-- Footer -->
    <div style="position: fixed; bottom: 0; left: 0; right: 0; font-size: 10px; font-weight: bold;">
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="width: 50%;">Email: sales@future-medicals.com</td>
          <td style="width: 50%;">Contact: +256 776 999379 / +256 703 966684</td>
        </tr>
      </table>
    </div>
  `,

  "Delivery Note": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');
      * {
        font-family: "PT Serif", "Times New Roman", Times, serif !important;
      }
      @media print {
        body, .print-format, .print-format * {
          font-family: "PT Serif", "Times New Roman", Times, serif !important;
        }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
      }
      body { padding-bottom: 0; }
      html body table, html body thead, html body tbody, html body tr, html body td, html body th, html body div, html body p {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      tbody tr, tbody td { height: auto !important; }
      thead { display: table-row-group; }
      tbody td { vertical-align: top; }
    </style>

    <div style="width: 100%; margin: 0 auto; padding: 0px;">

      <!-- Header -->
      <table style="width: 100%; border-collapse: collapse;">
        <tr>
          <td style="width: 50%; vertical-align: top;">
            <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Logo" style="height: 100px; width: 150px; max-width: 200px;">
          </td>
          <td style="width: 50%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="border: none; padding: 8px; text-align: end; font-size: 35px; font-weight: bold; line-height: 0.8;">Delivery Note</td>
              </tr>
              <tr>
                <td style="border: none; padding: 8px; text-align: end; font-weight: bold;">{{ doc.name }}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Delivered To + Info -->
      <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        <tr>
          <td style="width: 50%; vertical-align: top; padding-right: 20px;">
            <table style="border-collapse: collapse; width: 100%; font-size: 11px;">
              <tr>
                <td style="border: 1px solid black; line-height: 15px; font-weight: bold; padding: 10px;">Delivered To:</td>
              </tr>
              <tr>
                <td style="border: 1px solid black; width: 100%; padding: 10px;">
                  {{ doc.customer or '' }}
                </td>
              </tr>
            </table>
          </td>
          <td style="width: 50%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse; line-height: 0.3; font-size: 11px;">
              <tr>
                <td style="border: none; padding: 10px 8px; text-align: left;">Delivery Date :</td>
                <td style="border: none; padding: 10px 8px; text-align: left;">{{ frappe.utils.formatdate(doc.posting_date, "dd-MM-yyyy") }}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 10px 8px; text-align: left;">Terms :</td>
                <td style="border: none; padding: 10px 8px; text-align: left;">{{ doc.tc_name or 'None' }}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 10px 8px; text-align: left;">Cust Tin:</td>
                <td style="border: none; padding: 10px 8px; text-align: left;">None</td>
              </tr>
              <tr>
                <td style="border: none; padding: 10px 8px; text-align: left;">Company Tin:</td>
                <td style="border: none; padding: 10px 8px; text-align: left;">1014305606</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Items table -->
      <table style="width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 11px;">
        <thead>
          <tr>
            <th style="border: 1px solid black; padding: 8px; text-align: left; color: white; background-color: #444040; border-color: grey;">#</th>
            <th style="border: 1px solid black; padding: 8px; text-align: left; color: white; background-color: #444040; border-color: grey;">Item</th>
            <th style="border: 1px solid black; padding: 8px; text-align: left; color: white; background-color: #444040; border-color: grey;">Description</th>
            <th style="border: 1px solid black; padding: 8px; text-align: end; color: white; background-color: #444040; border-color: grey;">Qty</th>
          </tr>
        </thead>
        <tbody>
          {% for item in doc.items %}
          <tr style="border-bottom: 1px solid black;">
            <td style="color:black; text-align: center; padding: 8px 4px;">{{ loop.index }}</td>
            <td style="color:black; text-align: left; padding: 8px 4px";>{{ item.item_code }}</td>
            <td style="color:black; text-align: left; padding: 8px 4px;">
              {{ item.item_name or '' }}
              {% if item.description %}<br><span style="font-size: 10px; color: #444;">{{ item.description | safe }}</span>{% endif %}
            </td>
            <td style="color:black; text-align: right; padding: 8px 4px;">{{ item.qty }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>

      <!-- Delivered By / Received By -->
      <table style="width: 100%; border-collapse: collapse; margin-top: 30px;">
        <tr>
          <td style="width: 50%; vertical-align: top; padding-right: 15px;">
            <table style="border-collapse: collapse; width: 100%; font-size: 11px;">
              <tr>
                <td style="border: 1px solid black; line-height: 15px; font-weight: bold; padding: 8px 4px;">Delivered By:</td>
              </tr>
            </table>
          </td>
          <td style="width: 50%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
              <tr>
                <td style="border: 1px solid black; line-height: 15px; font-weight: bold; padding: 8px 4px;">Received By:</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Finance Dept. Stamp -->
      <table style="width: 100%; margin-top: 20px;">
        <tr>
          <td style="width: 30%; height: 140px; text-align: center; vertical-align: middle; position: relative;">
            {% if doc.stamp_image_data_url %}
            <div style="position: relative; width: 100%; height: 100%;">
              <img src="{{ doc.stamp_image_data_url }}" style="width: 100%; height: 100%; object-fit: contain; display: block;">
              <div style="position: absolute; top: 50%; left: 45%; transform: translate(-50%, -50%); color: red; font-weight: bold; font-size: 14px; letter-spacing: 2px; white-space: nowrap;">
                {{ frappe.utils.formatdate(doc.posting_date, "dd-MM-yyyy") }}
              </div>
            </div>
            {% endif %}
          </td>
          <td style="width: 31%;"></td>
          <td style="width: 30%;"></td>
        </tr>
      </table>

    </div>
  `,

  "Purchase Order": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');
      * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
      @media print {
        body, .print-format, .print-format * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
      }
      body { padding-bottom: 20mm; }
      html body table, html body thead, html body tbody, html body tr, html body td, html body th, html body div, html body p {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      tbody tr, tbody td { height: auto !important; }
      thead { display: table-row-group; }
      tbody td { vertical-align: top; }
    </style>

    <table style="width: 100%; border-collapse: collapse; font-size: 12px; color: #000;">

      <!-- HEADER -->
      <tr>
        <td style="width: 45%; vertical-align: top; padding-bottom: 15px;">
          <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Logo" style="width: 200px; height: 100px;">
        </td>
        <td style="width: 55%; vertical-align: top; text-align: right; padding-bottom: 15px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="text-align: right; font-size: 20px; font-weight: bold; padding-bottom: 4px;">{{ doc.company or '' }}</td></tr>
            <tr><td style="text-align: right; font-size: 22px; font-weight: bold; padding-bottom: 4px;">Purchase Order</td></tr>
            <tr><td style="text-align: right; font-size: 12px; padding-bottom: 4px;">{{ doc.name }}</td></tr>
          </table>
        </td>
      </tr>

      <!-- SUPPLIER + DATES -->
      <tr>
        <td style="width: 50%; vertical-align: top;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr><td style="padding-bottom: 2px;"><b>Supplier Name:</b></td></tr>
            <tr><td style="padding-bottom: 2px;">{{ doc.supplier or '' }}</td></tr>
          </table>
        </td>
        <td style="width: 50%; vertical-align: top;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr>
              <td style="width: 40%; text-align: right; padding-bottom: 4px;"><b>Date:</b></td>
              <td style="width: 60%; text-align: right; padding-bottom: 4px;">{{ frappe.utils.formatdate(doc.transaction_date, "dd-mm-yyyy") if doc.transaction_date else "" }}</td>
            </tr>
            <tr>
              <td style="text-align: right; padding-bottom: 4px;"><b>Schedule Date:</b></td>
              <td style="text-align: right; padding-bottom: 4px;">{{ frappe.utils.formatdate(doc.schedule_date, "dd-mm-yyyy") if doc.schedule_date else "" }}</td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- ITEMS TABLE -->
      <tr>
        <td colspan="2" style="padding-top: 15px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #000;">
            <thead>
              <tr>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 5%;">No</td>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 14%;">Item Code</td>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 41%;">Item Name</td>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 13%;">Quantity</td>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 13%;">Rate ({{ doc.currency }})</td>
                <td style="border: 1px solid #000; padding: 6px; font-weight: bold; width: 14%;">Amount ({{ doc.currency }})</td>
              </tr>
            </thead>
            <tbody>
              {% for row in doc.items %}
              <tr>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top;">{{ loop.index }}</td>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top;">{{ row.item_code }}</td>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top;">
                  {{ row.item_name or '' }}
                  {% if row.description %}<br><span style="font-size: 10px;">{{ row.description | safe }}</span>{% endif %}
                </td>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top;">{{ row.qty }}</td>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top; text-align: right;">{{ frappe.utils.fmt_money(row.rate) }}</td>
                <td style="border: 1px solid #000; padding: 6px; vertical-align: top; text-align: right;">{{ frappe.utils.fmt_money(row.amount) }}</td>
              </tr>
              {% endfor %}
              <tr>
                <td colspan="6" style="border: 1px solid #000; padding: 20px; background-color: #f5f5f5;">&nbsp;</td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>

      <!-- AMOUNTS IN WORDS + TOTALS -->
      <tr>
        <td style="width: 50%; vertical-align: top; padding-top: 10px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr><td style="padding-bottom: 2px;"><b>Amounts In Words:</b></td></tr>
            <tr><td>{{ frappe.utils.money_in_words(doc._computed_total or 0, doc.currency) }}</td></tr>
          </table>
        </td>
        <td style="width: 50%; vertical-align: top; padding-top: 10px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <tr>
              <td style="text-align: right; width: 60%; padding-bottom: 4px;"><b>Total:</b></td>
              <td style="text-align: right; width: 40%; padding-bottom: 4px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total or 0) }}</td>
            </tr>
            <tr>
              <td style="text-align: right; padding-bottom: 4px;"><b>Grand Total:</b></td>
              <td style="text-align: right; padding-bottom: 4px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total or 0) }}</td>
            </tr>
            <tr>
              <td style="text-align: right; padding-bottom: 4px;"><b>Tax Withholding Net Total:</b></td>
              <td style="text-align: right; padding-bottom: 4px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total) if doc._computed_total else 'None' }}</td>
            </tr>
          </table>
          </table>
        </td>
      </tr>

      <!-- SPACER -->
      <tr><td colspan="2" style="height: 50px;"></td></tr>

      <!-- APPROVAL TABLE -->
      <tr>
        <td colspan="2">
          <table style="width: 100%; margin-top: 20px;">
            <tbody>
              <tr>
                <td style="width: 33.3%; font-size: 12px;"><b>Requested By:</b></td>
                <td style="width: 33.3%; font-size: 12px;"><b>Checked By:</b></td>
                <td style="width: 33.3%; font-size: 12px;"><b>Approved By:</b></td>
              </tr>
              <tr>
                <td style="width: 33.3%; font-size: 12px;"><b>Name: </b>{{ doc._current_user_name or '' }}</td>
                <td style="width: 33.3%; font-size: 12px;"></td>
                <td style="width: 33.3%; font-size: 12px;"></td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </table>
  `,

    "Purchase Receipt": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');
      * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
      @media print {
        body, .print-format, .print-format * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
      }
      body { padding-bottom: 15mm; }
      html body table, html body thead, html body tbody, html body tr, html body td, html body th, html body div, html body p {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      tbody tr, tbody td { height: auto !important; }
      thead { display: table-row-group; }
      tbody td { vertical-align: top; }
    </style>

    <!-- Header -->
    <table style="width: 100%;">
      <tr>
        <td style="width: 25%; vertical-align: middle;">
          <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Future Med Logo" style="width: 150px; height: auto;" />
        </td>
        <td style="width: 50%; font-size: 15px; font-weight: bold; text-align: right;">
          {{ "RETURN NOTE" if doc.is_return else "GOODS RECEIVED NOTE" }}
        </td>
        <td style="width: 25%;">
          <div style="border-bottom: 1px solid black; font-size: 12px; padding: 7px 0;">
            <b>No.: </b>{{ doc.name }}
          </div>
          <div style="border-bottom: 1px solid black; font-size: 12px; padding: 7px 0;">
            <b>Date: </b>{{ frappe.utils.formatdate(doc.posting_date, "dd-mm-yyyy") }}
          </div>
        </td>
      </tr>
    </table>

    <!-- Info rows -->
    <table style="width: 100%;">
      <tr>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Supplier: </b>{{ doc.supplier or 'None' }}</td>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Transport: </b>{{ doc.custom_transport or 'None' }}</td>
      </tr>
      <tr>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Purchase Order No.: </b>{{ doc.custom_purchase_order_no or 'None' }}</td>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Vehicle No.: </b>{{ doc.custom_vehicle_no or 'None' }}</td>
      </tr>
    </table>

    <!-- Items table -->
    <table style="width: 100%; margin-top: 8px; border-collapse: collapse;">
      <thead>
        <tr>
          <td style="width: 5%; color: black; font-size: 10px; font-weight: bold; text-align: center; border: 1px solid #cfcfcf;">#</td>
          <td style="width: 9%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Code</td>
          <td style="width: 12%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Description</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Ordered</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Delivered</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Prev Rcpts</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">B/L</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Qty</td>
          <td style="width: 7%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Unit</td>
          <td style="width: 10%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Price ({{ doc.currency }})</td>
          <td style="width: 10%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Value ({{ doc.currency }})</td>
          <td style="width: 6%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Batch</td>
          <td style="width: 6%; color: black; font-size: 10px; font-weight: bold; border: 1px solid #cfcfcf;">Expiry</td>
        </tr>
      </thead>
      <tbody>
        {% for item in doc.items %}
        <tr>
          <td style="color: black; font-size: 10px; text-align: center; border: 1px solid #cfcfcf;">{{ loop.index }}.</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;">{{ item.item_code }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;">
            {{ item.item_name or '' }}
            {% if item.description %}<br><span style="font-size: 9px; color: #333;">{{ item.description | safe }}</span>{% endif %}
          </td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;"></td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;"></td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;"></td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;"></td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf; text-align: right;">{{ item.qty }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;">{{ item.uom or '' }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf; text-align: right">{{ frappe.utils.fmt_money(item.rate) }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf; text-align: right">{{ frappe.utils.fmt_money(item.amount) }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;">{{ item.batch_no or '' }}</td>
          <td style="color: black; font-size: 10px; border: 1px solid #cfcfcf;">{{ item.expiry_date or '' }}</td>
        </tr>
        {% endfor %}
      </tbody>
    </table>

    <!-- Remarks / Received By / Location / Signature -->
    <table style="width: 100%; margin-top: 10px;">
      <tr>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Remarks: </b>{{ doc.remarks or 'None' }}</td>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Received by: </b>{{ doc._current_user_name or 'None' }}</td>
      </tr>
      <tr>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Location: </b>{{ doc.custom_location or 'None' }}</td>
        <td style="width: 50%; font-size: 12px; padding: 6px 4px;"><b>Signature: </b></td>
      </tr>
    </table>

    <!-- Approval table -->
    <table style="width: 100%; margin-top: 20px;">
      <tr>
        <td style="width: 33.3%; font-size: 12px;"><b>Prepared By:</b></td>
        <td style="width: 33.3%; font-size: 12px;"><b>Verified By:</b></td>
        <td style="width: 33.3%; font-size: 12px;"><b>Approved By:</b></td>
      </tr>
      <tr>
        <td style="width: 33.3%; font-size: 12px;"><b>Name: </b>{{ doc._current_user_name or '' }}</td>
        <td style="width: 33.3%; font-size: 12px;">{% if doc.custom_verifier_name %}<b>Name: </b>{{ doc.custom_verifier_name }}{% endif %}</td>
        <td style="width: 33.3%; font-size: 12px;">{% if doc.custom_approver_name %}<b>Name: </b>{{ doc.custom_approver_name }}{% endif %}</td>
      </tr>
      <tr>
        <td style="width: 33.3%; font-size: 12px;">{% if doc.custom_date_prepared %}<b>Date: </b>{{ frappe.utils.formatdate(doc.custom_date_prepared, "dd-mm-yyyy") }}{% endif %}</td>
        <td style="width: 33.3%; font-size: 12px;">{% if doc.custom_date_verifed %}<b>Date: </b>{{ frappe.utils.formatdate(doc.custom_date_verifed, "dd-mm-yyyy") }}{% endif %}</td>
        <td style="width: 33.3%; font-size: 12px;">{% if doc.custom_date_approved %}<b>Date: </b>{{ frappe.utils.formatdate(doc.custom_date_approved, "dd-mm-yyyy") }}{% endif %}</td>
      </tr>
    </table>
  `,

    "Purchase Invoice": `
    <style>
      @import url('https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=swap');
      * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
      @media print {
        body, .print-format, .print-format * { font-family: "PT Serif", "Times New Roman", Times, serif !important; }
        th, td, thead, tr, table {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
      }
      body { padding-bottom: 20mm; font-size: 10px; }
      html body table, html body thead, html body tbody, html body tr, html body td, html body th, html body div, html body p {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      tbody tr, tbody td { height: auto !important; }
      thead { display: table-row-group; }
      tbody td { vertical-align: top; }
      .terms-box .ql-editor { height: auto !important; min-height: 0 !important; overflow: visible !important; padding: 0 !important; }
    </style>

    <div style="width: 100%; margin: 0 auto; padding: 0px;">

      <!-- Header -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 10px;">
        <tr>
          <td style="width: 45%; vertical-align: top;">
            <img src="{{ doc.logo_data_url or '/Future.jpg' }}" alt="Logo" style="height: 100px; width: 150px; max-width: 200px;">
          </td>
          <td style="width: 55%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="border: none; padding: 8px; text-align: end; font-size: 35px; font-weight: bold; line-height: 0.8;">Purchase Invoice</td></tr>
              <tr><td style="border: none; padding: 8px; text-align: end; font-weight: bold; line-height: 0.8;">{{ doc.name }}</td></tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Supplier + Dates -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <tr>
          <td style="width: 50%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="border: none; padding: 8px; text-align: left; font-size: 17px;">Supplier</td></tr>
              <tr><td style="border: none; padding: 8px; text-align: left; font-weight: bold;">{{ doc.supplier or '' }}</td></tr>
            </table>
          </td>
          <td style="width: 50%; vertical-align: top;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="border: none; padding: 8px; text-align: left;">Bill Date :</td>
                <td style="border: none; padding: 8px; text-align: left;">{{ frappe.utils.formatdate(doc.posting_date, "dd-mm-yyyy") }}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 8px; text-align: left;">Due Date :</td>
                <td style="border: none; padding: 8px; text-align: left;">{{ frappe.utils.formatdate(doc.due_date, "dd-mm-yyyy") if doc.due_date else '' }}</td>
              </tr>
              <tr>
                <td style="border: none; padding: 8px; text-align: left;">Terms :</td>
                <td style="border: none; padding: 8px; text-align: left;">{{ doc.payment_terms_template or 'None' }}</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Items table -->
      <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
        <thead>
          <tr>
            <th style="border: 1px solid black; padding: 8px; text-align: left; color: white; background-color: #444040; border-color: grey;">#</th>
            <th style="border: 1px solid black; padding: 8px; text-align: left; color: white; background-color: #444040; border-color: grey;">Item &amp; Description</th>
            <th style="border: 1px solid black; padding: 8px; text-align: end; color: white; background-color: #444040; border-color: grey;">Qty</th>
            <th style="border: 1px solid black; padding: 8px; text-align: end; color: white; background-color: #444040; border-color: grey;">Rate</th>
            <th style="border: 1px solid black; padding: 8px; text-align: end; color: white; background-color: #444040; border-color: grey;">Amount</th>
          </tr>
        </thead>
        <tbody>
          {% for item in doc.items %}
          <tr style="border-bottom: 1px solid black;">
            <td style="color:black; text-align: center; padding: 6px;">{{ loop.index }}</td>
            <td style="color:black; text-align: left; padding: 6px;">
              <b>{{ item.item_code }}</b>{% if item.item_name %} — {{ item.item_name }}{% endif %}
              {% if item.description %}<br><span style="font-size: 10px; color: #333;">{{ item.description | safe }}</span>{% endif %}
            </td>
            <td style="color:black; text-align: right; padding: 6px;">{{ item.qty }}</td>
            <td style="color:black; text-align: right; padding: 6px;">{{ frappe.utils.fmt_money(item.rate) }}</td>
            <td style="color:black; text-align: right; padding: 6px;">{{ frappe.utils.fmt_money(item.amount) }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>

    </div>

    <!-- Totals -->
    <div style="padding: 0px 10px 0px 0px; text-align: end; width: 100%; font-size: 14px;">
      <p style="margin: 20px 0px;">
        <span>Sub Total:</span> <span style="padding-left: 20px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total or 0) }}</span>
      </p>
      <p>
        <span style="font-weight: bold;">Total:</span> <span style="padding-left: 20px; font-weight: bold;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total or 0) }}</span>
      </p>
      <p style="margin: 20px 0px;">
        <span style="font-weight: bold;">Balance Due:</span> <span style="font-weight: bold; padding-left: 20px;">{{ doc.currency }} {{ frappe.utils.fmt_money(doc._computed_total or 0) }}</span>
      </p>
    </div>

    <!-- Terms box -->
    <div style="font-size: 11px; margin-top: 15px; padding: 0 10px;">
      <div style="font-weight: bold; padding: 8px 0;">Terms</div>
      <div class="terms-box">{{ doc.terms | safe }}</div>
    </div>
  `
};