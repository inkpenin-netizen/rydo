import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

const _blue = Color(0xFF004C91);
const _ink = Color(0xFF102348);
const _cyan = Color(0xFF00D5D0);

class HomeDashboardView extends StatelessWidget {
  const HomeDashboardView({
    super.key,
    required this.online,
    required this.demo,
    required this.onAvailability,
    required this.navigate,
    required this.refresh,
    this.summary,
    this.profile,
    this.order,
    this.offer,
  });
  final bool online, demo;
  final ValueChanged<bool> onAvailability;
  final ValueChanged<String> navigate;
  final Future<void> Function() refresh;
  final Map<String, dynamic>? summary, profile, order;
  final Widget? offer;

  String _money(dynamic amount) => '${amount ?? 0}'.replaceAllMapped(
    RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
    (m) => '${m[1]},',
  );
  String get _name =>
      '${profile?['name'] ?? (demo ? 'Suryaprakash S.' : 'Captain')}';
  String get _id => '${profile?['id'] ?? (demo ? 'CPT1024' : '—')}';
  bool get _verified =>
      demo ||
      profile?['kyc']?['status'] == 'verified' ||
      profile?['kyc']?['status'] == 'approved';

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xFFF2FAFF),
    body: RefreshIndicator(
      onRefresh: refresh,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Column(
              children: [
                Stack(
                  children: [
                    const Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 185,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              Color(0xFF00336E),
                              Color(0xFF007CBD),
                              Color(0xFF16C6DF),
                            ],
                          ),
                          borderRadius: BorderRadius.vertical(
                            bottom: Radius.circular(28),
                          ),
                        ),
                        child: CustomPaint(painter: _HeaderWaves()),
                      ),
                    ),
                    SafeArea(
                      bottom: false,
                      child: Column(
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 5, 10, 8),
                            child: Row(
                              children: [
                                Container(
                                  width: 35,
                                  height: 35,
                                  decoration: BoxDecoration(
                                    gradient: const LinearGradient(
                                      colors: [_cyan, Color(0xFF0088C0)],
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                    ),
                                    border: Border.all(
                                      color: Colors.white,
                                      width: 1.5,
                                    ),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: const Icon(
                                    Icons.add_rounded,
                                    color: Colors.white,
                                    size: 32,
                                  ),
                                ),
                                const SizedBox(width: 9),
                                const Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text.rich(
                                        TextSpan(
                                          children: [
                                            TextSpan(
                                              text: 'Medi',
                                              style: TextStyle(
                                                color: Colors.white,
                                              ),
                                            ),
                                            TextSpan(
                                              text: 'Route',
                                              style: TextStyle(color: _cyan),
                                            ),
                                          ],
                                        ),
                                        style: TextStyle(
                                          fontSize: 20,
                                          fontWeight: FontWeight.w800,
                                          height: 1,
                                        ),
                                      ),
                                      Text(
                                        'Captain App',
                                        style: TextStyle(
                                          color: Colors.white,
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                _headerAction(
                                  Icons.notifications_none_rounded,
                                  'Notifications',
                                  () => navigate('notifications'),
                                ),
                                const SizedBox(width: 8),
                                _headerAction(
                                  Icons.headset_mic_outlined,
                                  'Help and support',
                                  () => navigate('support'),
                                ),
                              ],
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(8, 7, 10, 15),
                            child: LayoutBuilder(
                              builder: (context, box) => Row(
                                children: [
                                  _avatar(),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        const Text(
                                          'Good Morning,',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 12,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        Text(
                                          _name,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 17,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                        InkWell(
                                          onTap: () async {
                                            await Clipboard.setData(
                                              ClipboardData(text: _id),
                                            );
                                            if (context.mounted) {
                                              ScaffoldMessenger.of(
                                                context,
                                              ).showSnackBar(
                                                const SnackBar(
                                                  content: Text(
                                                    'Captain ID copied',
                                                  ),
                                                ),
                                              );
                                            }
                                          },
                                          child: Row(
                                            children: [
                                              Flexible(
                                                child: Text(
                                                  'Captain ID: $_id',
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    color: Color(0xFFCBECFF),
                                                    fontSize: 10,
                                                  ),
                                                ),
                                              ),
                                              const SizedBox(width: 5),
                                              const Icon(
                                                Icons.copy_outlined,
                                                size: 12,
                                                color: Colors.white,
                                              ),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        _pill(
                                          _verified
                                              ? 'Verified'
                                              : 'KYC pending',
                                          _verified
                                              ? const Color(0xFFD3FFF0)
                                              : const Color(0xFFFFF1CE),
                                          _verified
                                              ? const Color(0xFF068657)
                                              : const Color(0xFF8C6500),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.only(
                                      left: 9,
                                      right: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: Colors.white,
                                      borderRadius: BorderRadius.circular(30),
                                      boxShadow: const [
                                        BoxShadow(
                                          color: Color(0x33003C70),
                                          blurRadius: 5,
                                          offset: Offset(0, 3),
                                        ),
                                      ],
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.circle,
                                          color: online
                                              ? const Color(0xFF25CB72)
                                              : Colors.grey,
                                          size: 9,
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          online ? 'Online' : 'Offline',
                                          style: const TextStyle(
                                            color: _ink,
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        SizedBox(
                                          width: box.maxWidth < 350 ? 42 : 50,
                                          height: 36,
                                          child: FittedBox(
                                            child: Switch(
                                              value: online,
                                              activeThumbColor: Colors.white,
                                              activeTrackColor: const Color(
                                                0xFF25CB72,
                                              ),
                                              onChanged: onAvailability,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 7),
                            child: _card(
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  vertical: 10,
                                ),
                                child: IntrinsicHeight(
                                  child: Row(
                                    children: [
                                      _stat(
                                        Icons.inventory_2_outlined,
                                        '${summary?['deliveries'] ?? (demo ? 12 : 0)}',
                                        "Today's\nDeliveries",
                                        const Color(0xFF008AF0),
                                      ),
                                      _divider(),
                                      _stat(
                                        Icons.sync,
                                        '${summary?['inProgress'] ?? (demo ? 3 : 0)}',
                                        'In Progress',
                                        const Color(0xFF008AF0),
                                      ),
                                      _divider(),
                                      _stat(
                                        Icons.check_circle_outline,
                                        '${summary?['completed'] ?? summary?['deliveries'] ?? (demo ? 9 : 0)}',
                                        'Completed',
                                        const Color(0xFF08C878),
                                      ),
                                      _divider(),
                                      _stat(
                                        Icons.cancel_outlined,
                                        '${summary?['cancelled'] ?? 0}',
                                        'Cancelled',
                                        const Color(0xFFFF6B69),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(7, 16, 7, 12),
                  child: Column(
                    children: [
                      _earnings(),
                      const SizedBox(height: 14),
                      if (offer != null) ...[
                        offer!,
                        const SizedBox(height: 14),
                      ],
                      _activeOrder(),
                      const SizedBox(height: 19),
                      const Row(
                        children: [
                          Icon(Icons.bolt, color: Color(0xFF0088DA), size: 25),
                          SizedBox(width: 7),
                          Text(
                            'Quick Actions',
                            style: TextStyle(
                              color: _ink,
                              fontSize: 18,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _quick(
                            Icons.add_box_outlined,
                            'Available\nOrders',
                            'order_request',
                          ),
                          const SizedBox(width: 9),
                          _quick(
                            Icons.receipt_long_outlined,
                            'Order\nHistory',
                            'history',
                          ),
                          const SizedBox(width: 9),
                          _quick(
                            Icons.account_balance_wallet_outlined,
                            'Earnings\n& Payout',
                            'earnings',
                          ),
                          const SizedBox(width: 9),
                          _quick(
                            Icons.headset_mic_outlined,
                            'Help &\nSupport',
                            'support',
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
    bottomNavigationBar: SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(25)),
          boxShadow: [BoxShadow(color: Color(0x142878A3), blurRadius: 10)],
        ),
        child: Row(
          children: [
            _nav(Icons.home_rounded, 'Home', null),
            _nav(Icons.inventory_2_outlined, 'Orders', 'order_request'),
            _nav(Icons.account_balance_wallet_outlined, 'Earnings', 'earnings'),
            _nav(Icons.headset_mic_outlined, 'Support', 'support'),
            _nav(Icons.person_outline, 'Profile', 'profile'),
          ],
        ),
      ),
    ),
  );

  Widget _avatar() {
    ImageProvider image = const AssetImage('assets/images/kyc/captain_kyc.png');
    try {
      if (profile?['photoData'] is String) {
        image = MemoryImage(
          base64Decode((profile!['photoData'] as String).split(',').last),
        );
      }
    } catch (_) {
      /* Use the default avatar for invalid photo data. */
    }
    return Container(
      width: 64,
      height: 70,
      padding: const EdgeInsets.all(2),
      decoration: const BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
      ),
      child: ClipOval(
        child: Image(
          image: image,
          fit: BoxFit.cover,
          alignment: const Alignment(-.65, -.5),
          errorBuilder: (_, _, _) =>
              const Icon(Icons.person, color: _blue, size: 40),
        ),
      ),
    );
  }

  Widget _headerAction(IconData icon, String label, VoidCallback action) =>
      SizedBox(
        width: 36,
        height: 36,
        child: IconButton(
          onPressed: action,
          tooltip: label,
          padding: EdgeInsets.zero,
          style: IconButton.styleFrom(
            backgroundColor: Colors.white.withValues(alpha: .16),
            side: BorderSide(color: Colors.white.withValues(alpha: .35)),
          ),
          icon: Icon(icon, color: Colors.white, size: 23),
        ),
      );
  Widget _card(Widget child) => Container(
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Colors.white, Color(0xFFF1F9FF)],
      ),
      borderRadius: BorderRadius.circular(17),
      border: Border.all(color: const Color(0xFFE1EFF8)),
      boxShadow: const [
        BoxShadow(
          color: Color(0x18227AA4),
          blurRadius: 6,
          offset: Offset(0, 3),
        ),
      ],
    ),
    child: child,
  );
  Widget _divider() => const VerticalDivider(
    width: 1,
    color: Color(0xFFE5EFF7),
    indent: 5,
    endIndent: 8,
  );
  Widget _stat(IconData icon, String value, String label, Color color) =>
      Expanded(
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(5),
              decoration: BoxDecoration(
                color: color.withValues(alpha: .10),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 21, color: color),
            ),
            Text(
              value,
              style: const TextStyle(
                fontSize: 22,
                color: _ink,
                fontWeight: FontWeight.w900,
                height: 1.05,
              ),
            ),
            const SizedBox(height: 3),
            Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 11,
                height: 1.15,
                color: Color(0xFF40577B),
              ),
            ),
          ],
        ),
      );
  Widget _pill(String label, Color background, Color foreground) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      label,
      style: TextStyle(
        color: foreground,
        fontSize: 10,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
  Widget _earnings() => ClipRRect(
    borderRadius: BorderRadius.circular(14),
    child: DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(colors: [_blue, Color(0xFF008EDE)]),
      ),
      child: CustomPaint(
        painter: _HeaderWaves(),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(9),
                decoration: BoxDecoration(
                  color: const Color(0xFF28AFE3),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: const Icon(
                  Icons.account_balance_wallet,
                  color: Colors.white,
                  size: 25,
                ),
              ),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      "Today's Earnings",
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        '₹${_money(summary?['earnings'] ?? (demo ? 1260 : 0))}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 30,
                          fontWeight: FontWeight.w800,
                          height: 1.1,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              TextButton(
                onPressed: () => navigate('earnings'),
                style: TextButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: _ink,
                  minimumSize: const Size(0, 28),
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                ),
                child: const Text(
                  'View Earnings',
                  style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  Widget _activeOrder() => _card(
    Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 7, 10, 7),
          child: Row(
            children: [
              const Icon(
                Icons.inventory_2_outlined,
                color: Color(0xFF008BE8),
                size: 23,
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'Active Order',
                  style: TextStyle(
                    color: _ink,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              if (order != null)
                _pill(
                  'In Progress',
                  const Color(0xFFD9FFF0),
                  const Color(0xFF0B965A),
                ),
            ],
          ),
        ),
        if (order == null)
          const Padding(
            padding: EdgeInsets.all(22),
            child: Text(
              'No active delivery. Go online to receive orders.',
              style: TextStyle(color: _ink),
            ),
          )
        else ...[
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 5, 10, 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  flex: 2,
                  child: Column(
                    children: [
                      _stop(
                        Icons.storefront_outlined,
                        '${order?['store']?['name'] ?? 'Pickup'}',
                        '${order?['store']?['area'] ?? ''} • ${order?['pickupKm'] ?? '—'} km',
                      ),
                      const Padding(
                        padding: EdgeInsets.only(left: 15),
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            '⋮',
                            style: TextStyle(
                              color: Color(0xFF008BE8),
                              height: .8,
                            ),
                          ),
                        ),
                      ),
                      _stop(
                        Icons.location_on,
                        '${order?['customer']?['name'] ?? 'Customer'}',
                        '${order?['customer']?['area'] ?? ''} • ${order?['deliveryKm'] ?? '—'} km',
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    children: [
                      _estimate(
                        'Est. Earnings',
                        '₹${_money(order?['fee'])}',
                        false,
                      ),
                      const SizedBox(height: 6),
                      _estimate(
                        'Est. Time',
                        demo
                            ? '18 min'
                            : '${order?['estimatedMinutes'] ?? '—'}${order?['estimatedMinutes'] == null ? '' : ' min'}',
                        true,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 11),
            child: SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: () => navigate(switch (order?['status']) {
                  'picked_up' => 'delivery_navigation',
                  'at_delivery' => 'delivery_verification',
                  'at_pickup' => 'pickup_verification',
                  _ => 'order_details',
                }),
                style: FilledButton.styleFrom(
                  backgroundColor: _blue,
                  minimumSize: const Size(0, 36),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                child: const Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.near_me, size: 19),
                    SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Continue Delivery',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                    Icon(Icons.arrow_forward, size: 21),
                  ],
                ),
              ),
            ),
          ),
        ],
      ],
    ),
  );
  Widget _stop(IconData icon, String title, String subtitle) => Row(
    children: [
      Container(
        width: 33,
        height: 33,
        decoration: BoxDecoration(
          color: const Color(0xFFE5F5FF),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: const Color(0xFF008BE8), size: 23),
      ),
      const SizedBox(width: 10),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: _ink,
                fontSize: 13,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              subtitle,
              maxLines: 2,
              style: const TextStyle(color: Color(0xFF40577B), fontSize: 10),
            ),
          ],
        ),
      ),
    ],
  );
  Widget _estimate(String label, String value, bool time) => Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 4),
    decoration: BoxDecoration(
      color: const Color(0xFFE9F4FE),
      borderRadius: BorderRadius.circular(11),
    ),
    child: Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (time) ...[
          const Icon(Icons.access_time, color: Color(0xFF008BE8), size: 19),
          const SizedBox(width: 6),
        ],
        Flexible(
          child: Column(
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 9,
                  height: 1.1,
                  color: Color(0xFF40577B),
                ),
              ),
              Text(
                value,
                style: TextStyle(
                  color: _ink,
                  fontWeight: FontWeight.w900,
                  fontSize: time ? 13 : 21,
                  height: 1.1,
                ),
              ),
            ],
          ),
        ),
      ],
    ),
  );
  Widget _quick(IconData icon, String label, String route) => Expanded(
    child: _card(
      InkWell(
        onTap: () => navigate(route),
        borderRadius: BorderRadius.circular(17),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 10),
          child: Column(
            children: [
              Icon(icon, color: const Color(0xFF008BE8), size: 27),
              const SizedBox(height: 5),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: _ink,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  height: 1.15,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
  Widget _nav(IconData icon, String label, String? route) => Expanded(
    child: Semantics(
      selected: route == null,
      child: InkWell(
        onTap: route == null ? null : () => navigate(route),
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 5),
          decoration: BoxDecoration(
            color: route == null ? const Color(0xFFDDEFFF) : Colors.transparent,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                icon,
                color: route == null
                    ? const Color(0xFF0059DE)
                    : const Color(0xFF496386),
                size: 25,
              ),
              Text(
                label,
                style: TextStyle(
                  color: route == null ? const Color(0xFF0059DE) : _ink,
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _HeaderWaves extends CustomPainter {
  const _HeaderWaves();
  @override
  void paint(Canvas canvas, Size size) {
    final wave = Path()
      ..moveTo(size.width * .5, 0)
      ..cubicTo(
        size.width * .3,
        size.height * .5,
        size.width * .05,
        size.height * .1,
        0,
        size.height * .9,
      )
      ..lineTo(0, 0)
      ..close();
    canvas.drawPath(wave, Paint()..color = Colors.white.withValues(alpha: .06));
    final right = Path()
      ..moveTo(size.width, size.height * .25)
      ..cubicTo(
        size.width * .6,
        size.height * .65,
        size.width * .75,
        size.height * .02,
        size.width * .45,
        size.height,
      )
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(right, Paint()..color = _cyan.withValues(alpha: .27));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
