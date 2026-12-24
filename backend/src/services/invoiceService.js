const PDFDocument = require('pdfkit');

function streamInvoicePdf(res, { order, items, user }) {
  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  const filename = `ShopSphere-Invoice-${order.order_number}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  const addr =
    typeof order.shipping_snapshot_json === 'string'
      ? JSON.parse(order.shipping_snapshot_json)
      : order.shipping_snapshot_json || {};

  // Header band
  doc.rect(0, 0, 595.28, 92).fill('#0f172a');
  doc.fillColor('#f43f5e').fontSize(24).font('Helvetica-Bold').text('ShopSphere', 45, 28);
  doc.fillColor('#cbd5e1').fontSize(10).font('Helvetica').text('Fashion • Beauty • Lifestyle', 45, 58);

  doc.fillColor('#ffffff').fontSize(14).font('Helvetica-Bold').text('TAX INVOICE', 400, 32, { align: 'right', width: 150 });
  doc.fillColor('#cbd5e1').fontSize(9).font('Helvetica').text(`#${order.order_number}`, 400, 52, { align: 'right', width: 150 });

  // Order meta + shipping address
  doc.fillColor('#1e293b').fontSize(10).font('Helvetica-Bold').text('BILL & SHIP TO', 45, 118);
  doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
  doc.text(addr.full_name || user?.name || 'Customer', 45, 134);
  doc.text(`${addr.line1 || ''}${addr.line2 ? ', ' + addr.line2 : ''}`);
  doc.text(`${addr.city || ''}, ${addr.state || ''} - ${addr.pincode || ''}`);
  doc.text(`Phone: ${addr.phone || user?.phone || '-'}`);

  doc.font('Helvetica-Bold').fillColor('#1e293b').text('ORDER DETAILS', 350, 118);
  doc.font('Helvetica').fillColor('#334155');
  doc.text(`Date: ${new Date(order.created_at).toLocaleDateString('en-IN')}`, 350, 134);
  doc.text(`Payment Method: ${String(order.payment_method).toUpperCase()}`);
  doc.text(`Payment Status: ${String(order.payment_status).toUpperCase()}`);
  doc.text(`Order Status: ${String(order.order_status).replace(/_/g, ' ').toUpperCase()}`);

  // Items table header
  let y = 220;
  doc.rect(45, y, 505, 24).fill('#f1f5f9');
  doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(9);
  doc.text('ITEM', 55, y + 7, { width: 220 });
  doc.text('VARIANT', 275, y + 7, { width: 85 });
  doc.text('QTY', 360, y + 7, { width: 40, align: 'center' });
  doc.text('PRICE', 400, y + 7, { width: 65, align: 'right' });
  doc.text('TOTAL', 470, y + 7, { width: 70, align: 'right' });

  y += 32;
  doc.font('Helvetica').fontSize(9).fillColor('#334155');

  for (const item of items) {
    doc.text(`${item.brand_snapshot ? item.brand_snapshot + ' - ' : ''}${item.title_snapshot}`, 55, y, { width: 215 });
    doc.text(`${item.size_snapshot} / ${item.color_snapshot}`, 275, y, { width: 85 });
    doc.text(String(item.qty), 360, y, { width: 40, align: 'center' });
    doc.text(`Rs.${Number(item.unit_price).toFixed(2)}`, 400, y, { width: 65, align: 'right' });
    doc.text(`Rs.${Number(item.line_total).toFixed(2)}`, 470, y, { width: 70, align: 'right' });
    y += 28;
    doc.moveTo(45, y - 6).lineTo(550, y - 6).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
  }

  // Totals summary
  y += 12;
  const rows = [
    ['Subtotal', `Rs.${Number(order.subtotal).toFixed(2)}`],
    ...(Number(order.discount_amount) > 0
      ? [[`Discount (${order.coupon_code_snapshot || 'Coupon'})`, `-Rs.${Number(order.discount_amount).toFixed(2)}`]]
      : []),
    ['Shipping', Number(order.shipping_fee) === 0 ? 'FREE' : `Rs.${Number(order.shipping_fee).toFixed(2)}`],
    ['GST (5%)', `Rs.${Number(order.tax_amount).toFixed(2)}`],
  ];

  for (const [label, value] of rows) {
    doc.font('Helvetica').fontSize(9.5).fillColor('#475569').text(label, 355, y, { width: 105, align: 'right' });
    doc.fillColor('#0f172a').text(value, 465, y, { width: 75, align: 'right' });
    y += 18;
  }

  y += 6;
  doc.rect(350, y, 200, 28).fill('#fff1f2');
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#e11d48').text('Grand Total', 358, y + 8, { width: 100, align: 'right' });
  doc.text(`Rs.${Number(order.total_amount).toFixed(2)}`, 462, y + 8, { width: 80, align: 'right' });

  // Footer
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#64748b')
    .text(
      'This is a computer-generated invoice issued by ShopSphere Retail Pvt. Ltd. Thank you for shopping with us!',
      45,
      760,
      { width: 505, align: 'center' }
    );

  doc.end();
}

module.exports = { streamInvoicePdf };
