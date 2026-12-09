import { orderService } from "./order.service.js";

export const orderController = {
    async getAll(_req, res) {
        try {
            const orders = await orderService.getAllOrders();
            return res.status(200).json(orders);
        } catch (err) {
            console.error("ERROR AL LISTAR ÓRDENES:", err.message);
            return res.status(err.statusCode || 500).json({ error: err.message });
        }
    },

    async getById(req, res) {
        try {
            const { id } = req.params;
            const order = await orderService.getOrderById(id);
            return res.status(200).json(order);
        } catch (err) {
            console.error("ERROR AL OBTENER ORDEN:", err.message);
            return res.status(err.statusCode || 404).json({ error: err.message });
        }
    },

    async update(req, res) {
        try {
            const { id } = req.params;
            const updatedOrder = await orderService.updateOrder(id, req.body, req.user?.id || null);
            return res.status(200).json({
                message: "Orden actualizada correctamente",
                orderId: updatedOrder.id,
            });
        } catch (err) {
            console.error("ERROR AL ACTUALIZAR ORDEN:", err.message);
            return res.status(err.statusCode || 500).json({ error: err.message });
        }
    },

    async create(req, res) {
        try {
            const order = await orderService.createOrder(req.body);
            return res.status(201).json({
                message: "Orden creada correctamente",
                orderId: order.id,
            });
        } catch (err) {
            console.error("ERROR BACKEND (ORDERS):", err.message);
            return res.status(err.statusCode || 500).json({
                error: err.message || "Error interno del servidor al crear la orden",
            });
        }
    },
};
