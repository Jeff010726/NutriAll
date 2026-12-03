// Each store policy has its own permanent URL. Product prices and eligibility live in the catalog.
export const storePolicyLinks = [
  ["policy.cookies", "/policies/cookies"],
  ["policy.medical", "/policies/medical"],
  ["policy.payment", "/policies/payment"],
  ["policy.delivery", "/policies/shipping"],
  ["policy.returns", "/policies/returns-refunds"],
  ["policy.cancellation", "/policies/cancellations"],
  ["policy.contact", "/policies/contact"],
];

export const storePolicyContent = {
  en: {
    payment: [
      ["Prices and currency", "Catalog prices are in US dollars (USD). Each listing identifies the unit or package, its contents and any eligibility conditions. Quantity discounts apply to the items and quantities specified on the listing."],
      ["Taxes and delivery charges", "Check the selected item’s price summary for included charges. Where tax or delivery costs are additional, confirm the total for your destination before agreeing to purchase."],
      ["Payment and unexpected charges", "Online checkout is currently closed. Selecting an item, requesting a call or submitting an inquiry does not charge you. If you have a question about a charge, give the team the transaction date and amount. Keep your card number and security code private."],
    ],
    shipping: [
      ["Delivery area and method", "For a physical item, ask whether delivery is available to your ZIP code and whether the item ships directly or is supplied through a partner. A service included in a package, such as a class, may have a separate appointment or access arrangement."],
      ["Costs and timing", "The product page explains whether shipping is included. Online orders are not yet open. Eligible destinations, applicable rates, preparation times and estimated transit times are still being finalized."],
      ["Address changes and delivery problems", "To ask about an address correction, delay, missing item or damaged parcel, contact the team with the product name and any order or tracking reference you received. Keep the packaging if the parcel arrived damaged."],
    ],
    "returns-refunds": [
      ["Return eligibility", "Online sales have not yet opened. Return windows, conditions for sealed, opened or used goods, and responsibility for return postage will be published before checkout opens. For bundles, ask about the physical item and any service already used."],
      ["How to request a return", "Contact the team with the item name, order reference if available, its condition and the reason for the request. For a damaged or faulty product, keep the packaging and describe the issue. Obtain the correct return instructions and destination before mailing anything."],
      ["Refund amount and timing", "Ask for the amount attributable to the item, any used services, delivery charges and tax. Refund processing times and payment-method details are not yet established. If following up on a refund, include the request reference and date rather than payment-card details."],
    ],
    cancellations: [
      ["Changing a consultation or class", "Contact the team with the appointment or class date and the change you want to make. For rescheduling, include your preferred times and time zone. Check your booking confirmation for the instructions specific to that provider or event."],
      ["Cancelling a product order", "Online ordering is not yet available. For a purchase arranged with the team, give your order reference and ask whether dispatch or redemption has begun. If goods have already shipped, consult the returns and refunds policy."],
      ["Bundles and services already used", "List the part of the package you want to cancel and any review or class already received. Cancellation deadlines, rescheduling fees and the treatment of used services will be specified before online packages go on sale."],
    ],
    contact: [
      ["Products, orders and scheduling", "Request a free call and specify the item, class or service you need help with. If you have a reference number, include it along with a convenient time to call. The team can discuss delivery, changes to a booking and after-sales questions."],
      ["Privacy requests", "For questions about personal information submitted to NutriAll, use the privacy email below. Describe the request and provide a way to reach you. Do not send payment-card numbers, insurance identifiers or medical records by ordinary email."],
    ],
  },
  zh: {
    payment: [
      ["价格与币种", "本站商品价格以美元（USD）显示。商品页会列出计价单位、套餐内容及适用资格。数量优惠适用于该商品页列明的商品和数量。"],
      ["运费、税费与总额", "请在所选商品的价格明细中查看哪些费用已经包含。若运费或税费另计，请在决定购买前确认寄往收货地的总金额。"],
      ["付款与账单疑问", "目前尚未开放在线付款。选择商品、预约电话或提交咨询都不会扣款。查询一笔费用时，请提供交易日期和金额。请勿通过表单或普通邮件发送完整卡号或安全码。"],
    ],
    shipping: [
      ["配送范围与交付方式", "咨询实物商品时，请提供收货邮编，确认当地是否可配送，以及由 NutriAll 还是合作方交付。套餐中的解读、课程等服务可能需要另行预约或领取使用方式。"],
      ["费用与预计时间", "商品页会说明价格是否包含运费。目前尚未开放在线下单，可配送地区、具体运费、备货时间和预计运输时间仍在确认中。"],
      ["修改地址或查询包裹", "如需更正收货地址，或遇到延迟、缺件、包裹破损，请联系团队并说明商品名称，附上已有的订单号或物流单号。收到破损包裹时，请保留外包装，以便核查。"],
    ],
    "returns-refunds": [
      ["哪些情况可以申请", "目前尚未开放在线销售。退货期限、未拆封或已使用商品的处理条件、退运费由谁承担，将于开放付款前公布。咨询组合套餐时，可分别询问实物商品与已使用服务的处理方式。"],
      ["怎样提出申请", "联系团队时，请说明商品名称、已有的订单编号、商品状态和退货原因。如有破损或故障，请保留包装并描述问题。请先取得退回地址和寄送说明，再寄出商品。"],
      ["退款金额与进度", "核对退款时，可请团队分别说明商品、已使用服务、运费和税费所占的金额。具体退款时效及退回方式尚待确定。查询进度时请提供申请日期及参考编号，无需提供完整银行卡资料。"],
    ],
    cancellations: [
      ["取消或更改预约", "请告知原预约或课程日期，以及你希望取消还是改期。需要改期时，请附上方便的日期、时间和时区。如已收到确认信息，请先查看其中针对该机构或活动的联系办法。"],
      ["取消商品订单", "目前尚未开放在线下单。如果你已通过团队安排购买，请提供订单编号，并询问商品是否已发货或兑换。已经寄出的商品可参阅退货与退款政策。"],
      ["只取消套餐中的一项", "请说明要取消的项目，以及是否已领取设备、完成解读或参加课程。套餐的取消时限、改期费用及已使用服务的退费规则将在开放线上销售前公布。"],
    ],
    contact: [
      ["商品、订单与预约", "你可以预约免费电话，在表单中注明要咨询的商品、课程或服务。如已有参考编号，可一并提供，并留下方便接听的时间。配送、改期和售后问题都可以通过这个入口联系团队。"],
      ["与个人资料有关的问题", "如需查询或更正已提交给 NutriAll 的个人资料，请使用下方的隐私联系邮箱，简述问题并留下联系方式。请勿通过普通邮件发送银行卡号、保险会员号或病历。"],
    ],
  },
  es: {
    payment: [
      ["Precios y moneda", "Los precios se muestran en dólares estadounidenses (USD). Cada ficha indica la unidad, el contenido del paquete y los requisitos aplicables. Los descuentos por cantidad se aplican según la ficha del producto."],
      ["Impuestos y envío", "Consulte el desglose del artículo seleccionado para saber qué cargos están incluidos. Si se añaden impuestos o envío, confirme el total para el destino antes de comprar."],
      ["Pagos y consultas sobre cargos", "Aún no se aceptan pagos en línea. Elegir un artículo o solicitar una consulta no genera un cargo. Para consultar un cobro, indique la fecha y el importe sin enviar el número completo de tarjeta ni el código de seguridad."],
    ],
    shipping: [
      ["Destinos y entrega", "Indique el código postal y pregunte si se puede entregar el artículo allí y si lo enviará el equipo o un proveedor. Las clases y otros servicios del paquete pueden requerir una cita aparte."],
      ["Gastos y plazos", "La ficha indica si el envío está incluido. Aún no se aceptan pedidos en línea. Los destinos, tarifas y tiempos estimados de preparación y transporte están pendientes de confirmación."],
      ["Dirección e incidencias", "Para corregir la dirección o consultar por retrasos, artículos faltantes o daños, contacte al equipo con el nombre del producto y la referencia de pedido o seguimiento disponible. Conserve el embalaje si llegó dañado."],
    ],
    "returns-refunds": [
      ["Condiciones", "La venta en línea aún no está abierta. Antes de habilitar el pago se publicarán los plazos, las condiciones para artículos cerrados, abiertos o usados y quién paga el envío de devolución. Para un paquete, consulte también por los servicios utilizados."],
      ["Solicitar una devolución", "Indique al equipo el artículo, la referencia disponible, su estado y el motivo. Si hay daños o un defecto, conserve el embalaje y describa el problema. Pida la dirección y las instrucciones antes de enviar el artículo."],
      ["Importes y seguimiento", "Pida el desglose del artículo, los servicios ya utilizados, el envío y los impuestos. El plazo y el método de reembolso están pendientes de confirmación. Para consultar el estado, facilite la referencia y la fecha de la solicitud sin enviar datos de tarjeta."],
    ],
    cancellations: [
      ["Citas y clases", "Indique la fecha de la cita o de la clase y si desea cancelarla o cambiarla. Para un cambio, incluya sus horarios preferidos y zona horaria. Consulte las instrucciones de su confirmación."],
      ["Pedidos de productos", "Aún no se aceptan pedidos en línea. Si organizó una compra con el equipo, indique la referencia y pregunte si el artículo ya se envió o canjeó. Para artículos enviados, consulte la política de devoluciones."],
      ["Servicios de un paquete", "Especifique qué parte desea cancelar y qué artículos o servicios ya recibió. Los plazos de cancelación, los cargos por cambios y las condiciones de los servicios utilizados se publicarán antes de abrir la venta en línea."],
    ],
    contact: [
      ["Productos, pedidos y citas", "Solicite una llamada gratuita e indique el artículo, la clase o el servicio sobre el que necesita ayuda. Incluya cualquier referencia disponible y el horario que le convenga para hablar de entregas, cambios o incidencias."],
      ["Consultas de privacidad", "Para consultar o corregir información personal, use el correo de privacidad que aparece abajo. Describa la solicitud e indique cómo podemos responderle. Evite enviar números de tarjeta, identificadores de seguro o historias clínicas por correo electrónico."],
    ],
  },
};
