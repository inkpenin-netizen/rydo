import 'dart:async';

import 'package:flutter/material.dart';

import 'order_alert.dart';
import 'app_palette.dart';

import 'module_catalog.dart';
import 'captain_api.dart';

const captainBlue = AppPalette.navy;
const captainNavy = AppPalette.ink;
const captainBackground = AppPalette.surface;

class ModuleScreen extends StatefulWidget {
  const ModuleScreen({super.key, required this.id});

  final String id;

  @override
  State<ModuleScreen> createState() => _ModuleScreenState();
}

class _ModuleScreenState extends State<ModuleScreen> {
  bool online = false;
  bool checked = false;
  String selected = '';
  final phone = TextEditingController();
  final otp = TextEditingController();
  final name = TextEditingController();
  final email = TextEditingController();
  final city = TextEditingController();
  final api = CaptainApi.instance;
  Map<String, dynamic>? dashboardData;
  Map<String, dynamic>? availableOrder;
  bool orderLoaded = false;
  Timer? orderTimer;
  String? alertedOrderId;
  static const demoOrder = <String, dynamic>{
    'id': 'ORD-98214',
    'fee': 72,
    'pickupKm': 2.4,
    'deliveryKm': 6.8,
    'store': {'name': 'CityCare Pharmacy', 'area': 'Velachery'},
    'customer': {'name': 'Ananya R.', 'area': 'Adyar'},
  };

  @override
  void initState() {
    super.initState();
    if (widget.id == 'dashboard' || widget.id == 'availability') {
      runApi(() async {
        final data = await api.dashboard();
        if (mounted && data != null) {
          setState(() {
            dashboardData = data;
            online = data['online'] == true;
          });
          if (online) await refreshOrder();
        }
      });
    }
    if (widget.id == 'dashboard') {
      if (api.enabled) {
        refreshOrder();
        orderTimer = Timer.periodic(const Duration(seconds: 10), (_) {
          if (ModalRoute.of(context)?.isCurrent == true) refreshOrder();
        });
      } else {
        availableOrder = demoOrder;
        orderLoaded = true;
      }
    }
    if (widget.id == 'order_request' && api.enabled) {
      runApi(() async {
        final order = await api.loadAvailableOrder();
        if (mounted) {
          setState(() {
            availableOrder = order;
            orderLoaded = true;
          });
        }
      });
    }
  }

  @override
  void dispose() {
    orderTimer?.cancel();
    phone.dispose();
    otp.dispose();
    name.dispose();
    email.dispose();
    city.dispose();
    super.dispose();
  }

  void go(String id) => Navigator.of(context).pushNamed('/$id');

  void message(String text) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));

  Future<void> runApi(Future<void> Function() action) async {
    try {
      await action();
    } catch (error) {
      if (!mounted) return;
      if (error is CaptainApiException) {
        final route = error.isNetwork
            ? '/error/network'
            : error.statusCode == 401
            ? '/error/session_expired'
            : (error.statusCode ?? 0) >= 500
            ? '/error/server'
            : null;
        if (route != null) {
          final retry = await Navigator.of(context).pushNamed<bool>(route);
          if (retry == true && mounted) await runApi(action);
          return;
        }
      }
      message(error.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> advance(
    String action,
    String next, [
    Map<String, dynamic>? data,
  ]) => runApi(() async {
    await api.orderAction(action, data);
    if (mounted) go(next);
  });

  Future<void> changeAvailability(bool value) => runApi(() async {
    if (value) prepareOrderAlert();
    await api.setAvailability(value);
    if (mounted) {
      setState(() => online = value);
      if (value && widget.id == 'dashboard') {
        if (api.enabled) {
          await refreshOrder();
        } else if (availableOrder != null) {
          playOrderAlert();
        }
      }
    }
  });

  Future<void> refreshOrder() async {
    if (!mounted || !api.enabled || api.token == null || !online) {
      return;
    }
    try {
      final order = await api.loadAvailableOrder();
      if (!mounted) return;
      final id = order?['id'] as String?;
      if (id != null && id != alertedOrderId) {
        alertedOrderId = id;
        playOrderAlert();
      }
      setState(() {
        availableOrder = order;
        orderLoaded = true;
      });
    } catch (error) {
      if (mounted) message(error.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final module = moduleById(widget.id);
    return Scaffold(
      backgroundColor: captainBackground,
      appBar: AppBar(
        title: Text(
          module.title,
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        backgroundColor: Colors.white,
        foregroundColor: captainNavy,
        actions: [
          IconButton(
            tooltip: 'All modules',
            onPressed: () => _showModules(context),
            icon: const Icon(Icons.apps_rounded),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [..._content(), if (!api.enabled) _flowLinks()],
        ),
      ),
      bottomNavigationBar: widget.id == 'dashboard' ? _bottomNav() : null,
    );
  }

  List<Widget> _content() => switch (widget.id) {
    'login' => [
      _hero(
        Icons.phone_android,
        'Welcome Back',
        'Enter your mobile number to continue',
      ),
      _field('Mobile number', '98765 43210', phone, TextInputType.phone),
      _button(
        'Send OTP',
        () => runApi(() async {
          final code = await api.sendOtp(phone.text);
          if (mounted) {
            setState(() => selected = 'otp');
            if (code != null) message('Development OTP: $code');
          }
        }),
      ),
      if (selected == 'otp') ...[
        _field('Enter OTP', '4 digit code', otp, TextInputType.number),
        _button(
          'Verify & Continue',
          () => runApi(() async {
            await api.verifyOtp(phone.text, otp.text);
            if (mounted) go('registration');
          }),
        ),
      ],
    ],
    'registration' => [
      _hero(
        Icons.person_add_alt_1,
        'Create Your Account',
        'Basic details to get started',
      ),
      _field('Full name', 'Your name', name),
      _field('Email', 'you@example.com', email),
      _field('City', 'Your city', city),
      _button(
        'Continue',
        () => runApi(() async {
          await api.request('PATCH', '/captain/me', {
            'name': name.text,
            'email': email.text,
            'city': city.text,
          });
          if (mounted) go('kyc');
        }),
      ),
    ],
    'kyc' => [
      _hero(
        Icons.verified_user,
        'Complete KYC',
        'Verify your identity to start',
      ),
      _tile(
        'Identity proof',
        'Aadhaar / Voter ID',
        Icons.badge_outlined,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Driving licence',
        'Upload your licence',
        Icons.person_outline,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Vehicle RC',
        'Registration certificate',
        Icons.directions_car_outlined,
        onTap: () => message('Document upload coming soon'),
      ),
      _tile(
        'Selfie verification',
        'Capture and verify',
        Icons.camera_alt_outlined,
        onTap: () => message('Camera verification coming soon'),
      ),
      _button('Continue', () => go('vehicle')),
    ],
    'vehicle' => [
      _hero(Icons.two_wheeler, 'My Vehicle', 'Manage your delivery vehicle'),
      _card(
        Column(
          children: [
            const Icon(Icons.two_wheeler, size: 90, color: captainBlue),
            const Text(
              'TN 09 AB 4321',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
            const Text('Honda Activa 6G'),
            const SizedBox(height: 8),
            _badge('Active', AppPalette.cyan),
          ],
        ),
      ),
      _tile('Vehicle details', 'Registration and model', Icons.info_outline),
      _tile('Documents', 'RC and insurance', Icons.folder_outlined),
      _tile(
        'Renewal alerts',
        'Stay up to date',
        Icons.notification_important_outlined,
      ),
      _button('Continue to Dashboard', () => go('dashboard')),
    ],
    'dashboard' => [
      _hero(
        Icons.waving_hand,
        'Good Morning, Captain!',
        'Your delivery overview',
      ),
      _tile(
        'Status',
        online ? 'Online' : 'Offline',
        Icons.circle,
        trailing: Switch(value: online, onChanged: changeAvailability),
      ),
      if (!api.enabled)
        _tile(
          'Demo mode',
          'Run with CAPTAIN_API_URL to receive live orders',
          Icons.info_outline,
        ),
      if (api.enabled && api.token == null)
        _tile(
          'Sign in required',
          'Sign in to receive orders',
          Icons.login,
          onTap: () => go('login'),
        ),
      if (online && availableOrder != null)
        _card(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'New Delivery Request',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.bold,
                  color: captainNavy,
                ),
              ),
              const SizedBox(height: 8),
              Text('${availableOrder?['id']}  ·  ₹${availableOrder?['fee']}'),
              Text(
                '${availableOrder?['store']?['name']} → ${availableOrder?['customer']?['area']}',
              ),
              _button('View Order', () => go('order_request')),
            ],
          ),
        ),
      if (api.enabled && online && availableOrder == null)
        _tile(
          'Waiting for orders',
          orderLoaded
              ? 'No new orders yet. Checking every 10 seconds.'
              : 'Checking for orders...',
          Icons.inbox_outlined,
        ),
      if (api.enabled && api.token != null)
        _outline('Enable order sound', prepareOrderAlert),
      if (api.enabled && api.token != null)
        _outline(
          'Create test order',
          () => runApi(() async {
            prepareOrderAlert();
            await api.createTestOrder();
            if (mounted) {
              await refreshOrder();
              final data = await api.dashboard();
              if (mounted) setState(() => dashboardData = data);
            }
          }),
        ),
      _summary(
        'Today’s Summary',
        '${dashboardData?['deliveries'] ?? (api.enabled ? 0 : 12)}',
        'Deliveries',
        '₹${dashboardData?['earnings'] ?? (api.enabled ? 0 : '1,260')}',
        'Earnings',
      ),
      Row(
        children: [
          Expanded(
            child: _stat(
              'New Orders',
              '${dashboardData?['newOrders'] ?? 3}',
              Icons.shopping_bag_outlined,
              () => go('order_request'),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _stat(
              'In Progress',
              '${dashboardData?['inProgress'] ?? 1}',
              Icons.inventory_2_outlined,
              () => go('order_details'),
            ),
          ),
        ],
      ),
      _section('Quick access'),
      _tile(
        'Go Online',
        'Manage availability',
        Icons.toggle_on_outlined,
        onTap: () => go('availability'),
      ),
      _tile(
        'Order history',
        'Past deliveries',
        Icons.history,
        onTap: () => go('history'),
      ),
    ],
    'availability' => [
      _hero(
        Icons.toggle_on_outlined,
        online ? 'You are Online' : 'Go Online',
        online
            ? 'You will receive nearby delivery orders.'
            : 'Start receiving delivery requests',
      ),
      _card(Switch.adaptive(value: online, onChanged: changeAvailability)),
      _button(online ? 'View New Orders' : 'Go Online', () {
        if (online) {
          go('order_request');
        } else {
          changeAvailability(true);
        }
      }),
      if (online) _outline('Go Offline', () => changeAvailability(false)),
    ],
    'order_request' => [
      if (api.enabled && availableOrder == null)
        _hero(
          Icons.inbox_outlined,
          orderLoaded ? 'No New Orders' : 'Checking for Orders',
          orderLoaded
              ? 'Go online to receive delivery requests.'
              : 'Please wait a moment.',
        )
      else ...[
        _hero(
          Icons.notifications_active,
          'New Delivery Request',
          'Accept to start this order',
        ),
        _summary(
          'Estimated earnings',
          '₹${availableOrder?['fee'] ?? 72}',
          '${availableOrder?['pickupKm'] ?? 2.4} km pickup',
          '${availableOrder?['deliveryKm'] ?? 6.8} km',
          'Delivery',
        ),
        _tile(
          'Pickup',
          '${availableOrder?['store']?['name'] ?? 'CityCare Pharmacy'}, ${availableOrder?['store']?['area'] ?? 'Velachery'}',
          Icons.local_pharmacy_outlined,
        ),
        _tile(
          'Drop off',
          '${availableOrder?['customer']?['name'] ?? 'Ananya R.'}, ${availableOrder?['customer']?['area'] ?? 'Adyar'}',
          Icons.location_on_outlined,
        ),
        _button('Accept Order', () => advance('accepted', 'order_details')),
        _outline('Reject', () => message('Order rejected')),
      ],
    ],
    'order_details' => [
      _orderHeader(),
      _tile(
        'Pickup',
        'CityCare Pharmacy, Velachery',
        Icons.local_pharmacy_outlined,
      ),
      _tile('Customer', 'Ananya R.', Icons.person_outline),
      _tile('Items', 'Medicines (3 items)', Icons.inventory_2_outlined),
      _tile('Payment', 'Prepaid', Icons.payments_outlined),
      _button('Navigate to Pickup', () => go('pickup_navigation')),
    ],
    'pickup_navigation' => [
      _map('To Pickup Location'),
      _outline('Location turned off?', () => go('error/location_off')),
      _outline(
        'Location permission denied?',
        () => go('error/permission_denied'),
      ),
      _tile(
        'CityCare Pharmacy',
        '2.4 km · 8 min',
        Icons.local_pharmacy_outlined,
      ),
      _button(
        'Arrived at Pickup',
        () => advance('at_pickup', 'pickup_verification'),
      ),
    ],
    'pickup_verification' => [
      _hero(
        Icons.qr_code_scanner,
        'Pickup Verification',
        'Scan shop QR or enter OTP',
      ),
      _card(const Icon(Icons.qr_code_2, size: 160, color: captainNavy)),
      _button('Scan QR Code', () => message('Scanner integration coming soon')),
      _field('Pickup OTP', 'Enter code', otp, TextInputType.number),
      _outline('Verify OTP', () => go('package_handover')),
    ],
    'package_handover' => [
      _hero(
        Icons.inventory_2_outlined,
        'Verify Pickup',
        'Confirm package from medical shop',
      ),
      _tile('Package count', '1 package', Icons.shopping_bag_outlined),
      _tile(
        'Seal intact',
        checked ? 'Yes' : 'Tap to confirm',
        Icons.verified_outlined,
        onTap: () => setState(() => checked = !checked),
      ),
      _tile(
        'Package photo',
        'Required',
        Icons.camera_alt_outlined,
        onTap: () => message('Camera integration coming soon'),
      ),
      _button(
        'Confirm Pickup',
        () => advance('picked_up', 'delivery_navigation', {
          'sealIntact': checked,
        }),
      ),
    ],
    'delivery_navigation' => [
      _map('To Customer'),
      _outline('Location turned off?', () => go('error/location_off')),
      _outline(
        'Location permission denied?',
        () => go('error/permission_denied'),
      ),
      _tile('Ananya R.', '6.8 km · 18 min', Icons.location_on_outlined),
      _button(
        'Arrived at Delivery',
        () => advance('at_delivery', 'delivery_verification'),
      ),
    ],
    'delivery_verification' => [
      _hero(
        Icons.verified_user_outlined,
        'Confirm Delivery',
        'Verify with customer',
      ),
      _field('Customer OTP', '4 digit code', otp, TextInputType.number),
      const Center(
        child: Text('or', style: TextStyle(color: AppPalette.navy)),
      ),
      _card(
        const SizedBox(
          height: 100,
          child: Center(
            child: Text(
              'Customer signature',
              style: TextStyle(color: AppPalette.navy),
            ),
          ),
        ),
      ),
      _button(
        'Complete Delivery',
        () => advance('delivered', 'delivery_success', {'proofType': 'otp'}),
      ),
      _outline('Unable to Deliver', () => go('failed_delivery')),
    ],
    'delivery_success' => [
      _hero(Icons.check_circle, 'Delivery Completed!', '#ORD-98214'),
      _summary('Earned', '₹72', 'Distance', '6.8 km', 'Time 18 min'),
      _button('Back to Home', () => go('dashboard')),
    ],
    'failed_delivery' => [
      _hero(
        Icons.assignment_return_outlined,
        'Delivery Failed?',
        'Select a reason',
      ),
      for (final reason in [
        'Customer not available',
        'Incorrect address',
        'Customer rejected order',
        'Other',
      ])
        _tile(
          reason,
          '',
          selected == reason
              ? Icons.radio_button_checked
              : Icons.radio_button_unchecked,
          onTap: () => setState(() => selected = reason),
        ),
      _button(
        'Request Return',
        () => selected.isEmpty
            ? message('Select a reason first')
            : runApi(() async {
                await api.orderAction('failed', {'reason': selected});
                await api.orderAction('return_requested');
                if (mounted) message('Return request recorded');
              }),
      ),
    ],
    'earnings' => [
      _hero(Icons.currency_rupee, 'My Earnings', 'Today’s earnings'),
      _summary('Today', '₹1,260', 'Deliveries', '12', 'Completed'),
      _tile('Incentives', '₹180', Icons.stars_outlined),
      _tile('Deductions', '₹20', Icons.remove_circle_outline),
      _button('Wallet & Payout', () => go('wallet')),
    ],
    'wallet' => [
      _hero(Icons.account_balance_wallet_outlined, 'Wallet', 'Manage payouts'),
      _summary('Available balance', '₹5,240', 'Bank', '•••• 6789', 'Verified'),
      _button('Withdraw', () => message('Payout integration coming soon')),
      _outline('Payout History', () => message('No payouts yet')),
    ],
    'history' => [
      _hero(Icons.history, 'Order History', 'Recent deliveries'),
      _tile(
        '#ORD-98234 · Delivered',
        'Today, 10:24 AM · ₹72',
        Icons.check_circle_outline,
        onTap: () => go('order_details'),
      ),
      _tile(
        '#ORD-98205 · Delivered',
        'Today, 08:40 AM · ₹68',
        Icons.check_circle_outline,
        onTap: () => go('order_details'),
      ),
      _tile(
        '#ORD-98198 · Returned',
        'Yesterday, 06:40 PM',
        Icons.assignment_return_outlined,
        onTap: () => go('failed_delivery'),
      ),
    ],
    'notifications' => [
      _hero(Icons.notifications_none, 'Notifications', 'Recent updates'),
      _tile(
        'New Order Assigned',
        '#ORD-98214 · Just now',
        Icons.new_releases_outlined,
        onTap: () => go('order_request'),
      ),
      _tile(
        'KYC Approved',
        'Your account is now active',
        Icons.verified_outlined,
        onTap: () => go('kyc'),
      ),
      _tile(
        'Document Expiry',
        'Insurance expires in 10 days',
        Icons.warning_amber_outlined,
        onTap: () => go('vehicle'),
      ),
      _tile(
        'Payout Credited',
        '₹1,800 credited to your bank',
        Icons.account_balance_outlined,
        onTap: () => go('wallet'),
      ),
    ],
    'support' => [
      _hero(Icons.support_agent, 'Help & Support', 'How can we help?'),
      _tile(
        'FAQs',
        'Common questions',
        Icons.help_outline,
        onTap: () => message('FAQ content coming soon'),
      ),
      _tile(
        'Raise a Ticket',
        'Get support from our team',
        Icons.confirmation_number_outlined,
        onTap: () => message('Support ticket integration coming soon'),
      ),
      _tile(
        'My Tickets',
        'Track your requests',
        Icons.folder_outlined,
        onTap: () => message('No tickets yet'),
      ),
      _tile(
        'Contact Support',
        'Call or chat with us',
        Icons.phone_outlined,
        onTap: () => message('Contact details coming soon'),
      ),
    ],
    'safety' => [
      _hero(Icons.shield_outlined, 'Safety', 'Get help during a delivery'),
      _card(const Icon(Icons.sos, size: 116, color: AppPalette.navy)),
      _button('SOS', () => message('SOS service integration coming soon')),
      _tile(
        'Share Live Location',
        'Keep trusted contacts informed',
        Icons.location_on_outlined,
      ),
      _tile(
        'Emergency Contacts',
        'Manage your contacts',
        Icons.contacts_outlined,
      ),
      _tile(
        'Report an Incident',
        'Tell us what happened',
        Icons.report_outlined,
      ),
    ],
    'profile' => [
      _hero(
        Icons.account_circle,
        'My Profile',
        'Suryaprakash S. · Captain ID: CPT1024',
      ),
      _tile('View / Edit Profile', 'Personal information', Icons.edit_outlined),
      _tile(
        'KYC Status',
        'Verified',
        Icons.verified_user_outlined,
        onTap: () => go('kyc'),
      ),
      _tile(
        'Vehicle Details',
        'TN 09 AB 4321',
        Icons.two_wheeler,
        onTap: () => go('vehicle'),
      ),
      _tile(
        'Bank Account',
        '•••• 6789',
        Icons.account_balance_outlined,
        onTap: () => go('wallet'),
      ),
    ],
    'settings' => [
      _hero(Icons.settings_outlined, 'Settings', 'App preferences'),
      _tile('Language', 'English', Icons.language_outlined),
      _tile(
        'Notifications',
        'Enabled',
        Icons.notifications_outlined,
        trailing: Switch(
          value: checked,
          onChanged: (value) => setState(() => checked = value),
        ),
      ),
      _tile('Navigation App', 'Google Maps', Icons.navigation_outlined),
      _tile('App Update', 'v1.0.0', Icons.system_update_outlined),
      _tile('Privacy & Terms', '', Icons.privacy_tip_outlined),
      _outline(
        'Logout',
        () => runApi(() async {
          await api.request('POST', '/auth/logout');
          api.token = null;
          api.currentOrderId = null;
          if (mounted) go('login');
        }),
      ),
    ],
    _ => [_hero(Icons.dashboard, 'Captain', 'Choose a module')],
  };

  Widget _hero(IconData icon, String title, String subtitle) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 24),
    child: Column(
      children: [
        CircleAvatar(
          radius: 38,
          backgroundColor: AppPalette.mint.withValues(alpha: .22),
          child: Icon(icon, size: 40, color: captainBlue),
        ),
        const SizedBox(height: 16),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 23,
            fontWeight: FontWeight.w800,
            color: captainNavy,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          subtitle,
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 14, color: AppPalette.navy),
        ),
      ],
    ),
  );

  Widget _card(Widget child) => Card(
    color: Colors.white,
    elevation: 0,
    margin: const EdgeInsets.only(bottom: 12),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    child: Padding(padding: const EdgeInsets.all(20), child: child),
  );

  Widget _tile(
    String title,
    String subtitle,
    IconData icon, {
    VoidCallback? onTap,
    Widget? trailing,
  }) => _card(
    ListTile(
      contentPadding: EdgeInsets.zero,
      leading: CircleAvatar(
        backgroundColor: AppPalette.mint.withValues(alpha: .22),
        child: Icon(icon, color: captainBlue),
      ),
      title: Text(
        title,
        style: const TextStyle(fontWeight: FontWeight.w700, color: captainNavy),
      ),
      subtitle: subtitle.isEmpty ? null : Text(subtitle),
      trailing:
          trailing ?? (onTap == null ? null : const Icon(Icons.chevron_right)),
      onTap: onTap,
    ),
  );

  Widget _field(
    String label,
    String hint, [
    TextEditingController? controller,
    TextInputType? type,
  ]) => Padding(
    padding: const EdgeInsets.only(bottom: 14),
    child: TextField(
      controller: controller,
      keyboardType: type,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        filled: true,
        fillColor: Colors.white,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14),
          borderSide: BorderSide.none,
        ),
      ),
    ),
  );

  Widget _button(String label, VoidCallback onTap) => Padding(
    padding: const EdgeInsets.only(top: 10, bottom: 8),
    child: SizedBox(
      width: double.infinity,
      height: 52,
      child: FilledButton(
        onPressed: onTap,
        style: FilledButton.styleFrom(
          backgroundColor: captainBlue,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
      ),
    ),
  );

  Widget _outline(String label, VoidCallback onTap) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: SizedBox(
      width: double.infinity,
      height: 48,
      child: OutlinedButton(onPressed: onTap, child: Text(label)),
    ),
  );

  Widget _summary(
    String title,
    String value1,
    String label1,
    String value2,
    String label2,
  ) => Container(
    margin: const EdgeInsets.only(bottom: 14),
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [AppPalette.cyan, AppPalette.navy],
      ),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(child: _summaryValue(value1, label1)),
            Expanded(child: _summaryValue(value2, label2)),
          ],
        ),
      ],
    ),
  );

  Widget _summaryValue(String value, String label) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        value,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 24,
          fontWeight: FontWeight.w800,
        ),
      ),
      Text(label, style: const TextStyle(color: Colors.white70)),
    ],
  );

  Widget _stat(String label, String value, IconData icon, VoidCallback onTap) =>
      InkWell(
        onTap: onTap,
        child: _card(
          Column(
            children: [
              Icon(icon, color: captainBlue),
              const SizedBox(height: 8),
              Text(label),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
        ),
      );

  Widget _section(String title) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 12, 2, 10),
    child: Text(
      title,
      style: const TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.bold,
        color: captainNavy,
      ),
    ),
  );

  Widget _badge(String text, Color color) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
    decoration: BoxDecoration(
      color: color.withValues(alpha: .12),
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(
      text,
      style: TextStyle(color: color, fontWeight: FontWeight.bold),
    ),
  );

  Widget _orderHeader() => Column(
    children: [
      _hero(Icons.receipt_long, 'Order Details', '#ORD-98214'),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _badge('Pickup', AppPalette.cyan),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 10),
            child: Icon(Icons.arrow_forward, size: 18),
          ),
          _badge('Deliver', captainBlue),
        ],
      ),
      const SizedBox(height: 20),
    ],
  );

  Widget _map(String label) => Container(
    height: 300,
    margin: const EdgeInsets.only(bottom: 16),
    decoration: BoxDecoration(
      color: AppPalette.mint.withValues(alpha: .18),
      borderRadius: BorderRadius.circular(18),
    ),
    child: Stack(
      children: [
        for (var i = 0; i < 7; i++)
          Positioned(
            top: i * 46.0,
            left: 0,
            right: 0,
            child: Container(
              height: 8,
              color: Colors.white.withValues(alpha: .75),
            ),
          ),
        for (var i = 0; i < 5; i++)
          Positioned(
            left: i * 75.0,
            top: 0,
            bottom: 0,
            child: Container(
              width: 8,
              color: Colors.white.withValues(alpha: .75),
            ),
          ),
        const Center(child: Icon(Icons.route, color: captainBlue, size: 90)),
        Positioned(
          bottom: 15,
          left: 15,
          right: 15,
          child: _card(
            Text(label, style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ),
      ],
    ),
  );

  Widget _bottomNav() => NavigationBar(
    selectedIndex: 0,
    onDestinationSelected: (index) =>
        go(['dashboard', 'history', 'wallet', 'support', 'profile'][index]),
    destinations: const [
      NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
      NavigationDestination(
        icon: Icon(Icons.list_alt_outlined),
        label: 'Orders',
      ),
      NavigationDestination(
        icon: Icon(Icons.account_balance_wallet_outlined),
        label: 'Wallet',
      ),
      NavigationDestination(icon: Icon(Icons.help_outline), label: 'Help'),
      NavigationDestination(icon: Icon(Icons.person_outline), label: 'Profile'),
    ],
  );

  Widget _flowLinks() {
    final previous = previousModule(widget.id);
    final next = nextModule(widget.id);
    return Padding(
      padding: const EdgeInsets.only(top: 28, bottom: 16),
      child: Row(
        children: [
          if (previous != null)
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => Navigator.of(
                  context,
                ).pushReplacementNamed('/${previous.id}'),
                icon: const Icon(Icons.arrow_back, size: 18),
                label: Text(
                  'Previous: ${previous.title}',
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          if (previous != null && next != null) const SizedBox(width: 10),
          if (next != null)
            Expanded(
              child: FilledButton.icon(
                onPressed: () =>
                    Navigator.of(context).pushReplacementNamed('/${next.id}'),
                icon: const Icon(Icons.arrow_forward, size: 18),
                label: Text(
                  'Next: ${next.title}',
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
        ],
      ),
    );
  }

  void _showModules(BuildContext context) => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * .75,
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.all(18),
              child: Text(
                'Captain Modules',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
            ),
            Expanded(
              child: ListView.builder(
                itemCount: captainModules.length,
                itemBuilder: (context, index) {
                  final module = captainModules[index];
                  return ListTile(
                    leading: Icon(module.icon, color: captainBlue),
                    title: Text('${index + 1}. ${module.title}'),
                    onTap: () {
                      Navigator.pop(sheetContext);
                      go(module.id);
                    },
                  );
                },
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
