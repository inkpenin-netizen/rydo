import 'dart:async';
import 'package:flutter/material.dart';
import 'captain_api.dart';
import 'order_alert.dart';
import 'delivery_offer_card.dart';
import 'dart:ui' show ImageFilter;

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
  String? offerSession;
  final minimizedOrders = <String>{};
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
    if (offerSession != api.token) {
      offerSession = api.token;
      minimizedOrders.clear();
    }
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
      // Minimizing silences only this popup, not the shared available orders.
      final next = valid.where((o) => !minimizedOrders.contains(o['id'])).firstOrNull;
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
        Positioned.fill(child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 3, sigmaY: 3),
          child: const ModalBarrier(dismissible: false, color: Color(0x660C1830)),
        )),
        Positioned.fill(child: SafeArea(
          child: Align(alignment: Alignment.bottomCenter,
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(4, 24, 4, 8),
              child: DeliveryOfferCard(
                key: ValueKey(offer!['id']),
                order: offer!, accepting: accepting, error: error,
                onAccept: accept,
                onMinimize: () {
                  if (accepting) return;
                  minimizedOrders.add(offer!['id'] as String);
                  setState(() => offer = null);
                },
              ),
            ),
          ),
        )),
      ],
    ],
  );
}
