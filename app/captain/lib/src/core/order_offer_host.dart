import 'dart:async';
import 'package:flutter/material.dart';
import 'captain_api.dart';
import 'order_alert.dart';

/// Foreground offers remain visible above every screen without stacking dialogs.
class OrderOfferHost extends StatefulWidget {
  const OrderOfferHost({
    super.key,
    required this.child,
    required this.navigatorKey,
  });
  final Widget child;
  final GlobalKey<NavigatorState> navigatorKey;
  @override
  State<OrderOfferHost> createState() => _OrderOfferHostState();
}

class _OrderOfferHostState extends State<OrderOfferHost>
    with WidgetsBindingObserver {
  final api = CaptainApi.instance;
  Timer? timer;
  Map<String, dynamic>? offer;
  bool polling = false, accepting = false, foreground = true;
  String? error;
  DateTime? lastSound;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    timer = Timer.periodic(const Duration(seconds: 2), (_) => poll());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    foreground = state == AppLifecycleState.resumed;
    if (foreground) unawaited(poll(refreshLocation: true));
  }

  @override
  void dispose() {
    timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  Future<void> poll({bool refreshLocation = false}) async {
    if (!mounted || polling || accepting || !foreground) return;
    if (!api.enabled || api.token == null) {
      if (offer != null) setState(() => offer = null);
      return;
    }
    polling = true;
    final session = api.token;
    try {
      await api.syncDispatchLocation(force: refreshLocation);
      final orders = await api.loadAvailableOrders();
      if (!mounted || accepting || session != api.token) return;
      final valid = orders.where(
        (o) =>
            DateTime.tryParse('${o['expiresAt']}')?.isAfter(DateTime.now()) ==
            true,
      );
      final next = valid.firstOrNull;
      setState(() {
        if (offer?['id'] != next?['id']) {
          error = null;
          lastSound = null;
        }
        offer = next;
      });
      if (next != null &&
          foreground &&
          (lastSound == null ||
              DateTime.now().difference(lastSound!).inSeconds >= 4)) {
        playOrderAlert();
        lastSound = DateTime.now();
      }
    } catch (_) {
      // Do not leave a stale, unverified offer actionable after a network failure.
      if (mounted) setState(() => offer = null);
    } finally {
      polling = false;
    }
  }

  Future<void> accept() async {
    if (offer == null || accepting) return;
    final id = offer!['id'] as String;
    prepareOrderAlert();
    setState(() {
      accepting = true;
      error = null;
    });
    try {
      await api.acceptOrder(id);
      if (!mounted) return;
      setState(() => offer = null);
      widget.navigatorKey.currentState?.pushNamed('/order_details');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        if (e is CaptainApiException &&
            [401, 404, 409].contains(e.statusCode)) {
          offer = null;
        } else {
          error = e.toString();
        }
      });
    } finally {
      if (mounted) setState(() => accepting = false);
    }
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      widget.child,
      if (offer != null) ...[
        const Positioned.fill(
          child: ModalBarrier(dismissible: false, color: Color(0x660C2944)),
        ),
        Positioned.fill(
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(24),
                child: Material(
                  color: Colors.white,
                  elevation: 16,
                  borderRadius: BorderRadius.circular(24),
                  child: Container(
                    constraints: const BoxConstraints(maxWidth: 390),
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const CircleAvatar(
                          radius: 30,
                          backgroundColor: Color(0xFFE0F7FA),
                          child: Icon(
                            Icons.delivery_dining,
                            size: 36,
                            color: Color(0xFF008CA8),
                          ),
                        ),
                        const SizedBox(height: 16),
                        const Text(
                          'New delivery request',
                          style: TextStyle(
                            fontSize: 23,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          '${offer!['store']?['name'] ?? 'Pickup'}',
                          textAlign: TextAlign.center,
                        ),
                        Text(
                          '${offer!['store']?['address'] ?? offer!['store']?['area'] ?? ''}',
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          '${offer!['environment'] == 'test' ? 'Test earnings' : 'Estimated earnings'}: ₹${(offer!['fee'] as num? ?? 0).toStringAsFixed(2)}',
                          style: const TextStyle(fontWeight: FontWeight.w600),
                        ),
                        if ((offer!['incentive'] as num? ?? 0) > 0)
                          Text('Includes ₹${(offer!['incentive'] as num).toStringAsFixed(2)} incentive'),
                        if (error != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 12),
                            child: Text(
                              error!,
                              style: const TextStyle(color: Colors.red),
                            ),
                          ),
                        const SizedBox(height: 24),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton(
                                onPressed: accepting
                                    ? null
                                    : () {
                                        prepareOrderAlert();
                                        api.rejectOrder(offer!['id'] as String);
                                        setState(() => offer = null);
                                      },
                                child: const Text('Reject'),
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: FilledButton(
                                onPressed: accepting ? null : accept,
                                child: Text(
                                  accepting ? 'Accepting...' : 'Accept',
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    ],
  );
}
