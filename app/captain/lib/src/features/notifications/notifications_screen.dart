import 'package:captain/src/core/widgets/bike_loader.dart';
import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/captain_api.dart';
import '../../core/captain_locale.dart';
import '../errors/error_screen.dart';

const _brand = Color(0xFF05A5C9);
const _navy = Color(0xFF003B70);
const _background = Color(0xFFF2F9FC);
const _ink = Color(0xFF101828);
const _muted = Color(0xFF667085);
const _light = Color(0xFFE5F6FA);
const _border = Color(0xFFDCE5EB);
const _pageSize = 20;

enum _Category {
  orders('Orders', _navy, Icons.inventory_2_outlined),
  payments(
    'Payments',
    Color(0xFF168044),
    Icons.account_balance_wallet_outlined,
  ),
  account('Account', Color(0xFF007A80), Icons.verified_user_outlined),
  documents('Documents', Color(0xFF9A5700), Icons.warning_amber_rounded),
  general('General', _navy, Icons.notifications_none_rounded);

  const _Category(this.title, this.color, this.icon);
  final String title;
  final Color color;
  final IconData icon;
}

class _Notification {
  _Notification(this.data);
  final Map<String, dynamic> data;

  String? get id => _string('id');
  String? get orderId => _string('orderId');
  String? get transactionId => _string('transactionId');
  String? get title => _string('title');
  String? get body =>
      _string('body') ?? _string('message') ?? _string('description');
  DateTime? get createdAt =>
      DateTime.tryParse(_string('createdAt') ?? '')?.toLocal();
  bool get unread =>
      data['readAt'] == null && data['read'] != true && data['isRead'] != true;
  _Category get category => switch (_string('category')?.toLowerCase()) {
    'order' || 'orders' => _Category.orders,
    'payment' || 'payments' => _Category.payments,
    'account' => _Category.account,
    'document' || 'documents' => _Category.documents,
    _ => _Category.general,
  };
  String? get route => switch ((category, _string('destination'))) {
    (_Category.account, 'profile') => '/profile',
    (_Category.account || _Category.documents, 'kyc') => '/kyc',
    (_Category.documents, 'vehicle') => '/vehicle',
    _ => null,
  };
  bool get hasDestination =>
      route != null ||
      (category == _Category.orders && orderId != null) ||
      (category == _Category.payments && transactionId != null);

  String? _string(String key) {
    final value = data[key];
    return value is String && value.trim().isNotEmpty ? value : null;
  }
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen>
    with WidgetsBindingObserver {
  final _api = CaptainApi.instance;
  final _scroll = ScrollController();
  List<_Notification>? _items;
  _Category? _filter;
  Object? _error;
  Timer? _poll;
  bool _loading = false;
  bool _acting = false;
  int _limit = _pageSize;

  bool get _signedIn => _api.enabled && _api.token != null;
  int get _unread => _items?.where((item) => item.unread).length ?? 0;
  bool get _canMarkAll => _unread > 0 && !_acting && !_loading;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
    if (_signedIn) {
      _poll = Timer.periodic(const Duration(seconds: 30), (_) {
        if (WidgetsBinding.instance.lifecycleState ==
                AppLifecycleState.resumed &&
            ModalRoute.of(context)?.isCurrent == true) {
          _load(background: true);
        }
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed &&
        ModalRoute.of(context)?.isCurrent == true) {
      _load(background: true);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _poll?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _load({bool background = false}) async {
    if (_loading || _acting || !_signedIn) return;
    setState(() {
      _loading = true;
      if (!background) _error = null;
    });
    try {
      final rows = await _api.notifications();
      if (mounted) _replace(rows);
    } catch (error) {
      if (mounted && (!background || _expired(error))) _setError(error);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _replace(List<dynamic> rows) {
    final ids = <String>{};
    final items =
        [
          for (final row in rows.whereType<Map<String, dynamic>>())
            if (row['id'] is! String || ids.add(row['id'] as String))
              _Notification(row),
        ]..sort((a, b) {
          final date = (b.createdAt?.millisecondsSinceEpoch ?? 0).compareTo(
            a.createdAt?.millisecondsSinceEpoch ?? 0,
          );
          return date == 0 ? (a.id ?? '').compareTo(b.id ?? '') : date;
        });
    setState(() {
      _items = items;
      _error = null;
    });
  }

  bool _expired(Object error) =>
      error is CaptainApiException && error.statusCode == 401;

  void _setError(Object error) => setState(() {
    _error = error;
    if (_expired(error)) _items = null;
  });

  void _message(String text) => ScaffoldMessenger.of(
    context,
  ).showSnackBar(SnackBar(content: CaptainText(text)));

  Future<void> _markAll() async {
    if (!_canMarkAll) return;
    setState(() => _acting = true);
    try {
      final rows = await _api.markNotificationsRead();
      if (mounted) _replace(rows);
    } catch (error) {
      if (mounted) {
        if (_expired(error)) {
          _setError(error);
        } else {
          _message('Could not mark notifications as read. Try again.');
        }
      }
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }

  Future<void> _open(_Notification item) async {
    if (_acting || _loading) return;
    setState(() => _acting = true);
    try {
      final id = item.id;
      if (item.unread && id != null) {
        final updated = await _api.markNotificationsRead(id: id);
        if (!mounted) return;
        _replace(updated);
      }
      if (item.route case final String route) {
        await Navigator.pushNamed(context, route);
        return;
      }
      Map<String, dynamic>? linked;
      var unavailable = false;
      try {
        if ((item.category, item.orderId) case (
          _Category.orders,
          final String orderId,
        )) {
          linked = await _api.notificationOrder(orderId);
        } else if ((item.category, item.transactionId) case (
          _Category.payments,
          final String transactionId,
        )) {
          linked = await _api.notificationTransaction(transactionId);
        }
      } on CaptainApiException catch (error) {
        if (![403, 404, 409, 410].contains(error.statusCode)) rethrow;
        unavailable = true;
      }
      if (mounted) await _details(item, linked, unavailable);
    } catch (error) {
      if (mounted) {
        if (_expired(error)) {
          _setError(error);
        } else {
          _message('Could not open this notification. Try again.');
        }
      }
    } finally {
      if (mounted) setState(() => _acting = false);
    }
  }

  Duration _duration(BuildContext context) =>
      MediaQuery.disableAnimationsOf(context)
      ? Duration.zero
      : const Duration(milliseconds: 220);

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final matching = (_items ?? const <_Notification>[]).where(
      (item) => _filter == null || item.category == _filter,
    );
    final rows = <Object>[];
    String? lastGroup;
    for (final item in matching.take(_limit)) {
      final label = _group(context, now, item.createdAt);
      if (label != lastGroup) rows.add(label);
      rows.add(item);
      lastGroup = label;
    }

    return Scaffold(
      backgroundColor: _background,
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 550),
          child: Stack(
            fit: StackFit.expand,
            children: [
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0x70F2F9FC), _background, Color(0xDDF2F9FC)],
                    stops: [0, .35, 1],
                  ),
                ),
              ),
              SafeArea(
                child: BikeRefreshIndicator(
                  color: _brand,
                  onRefresh: _load,
                  child: CustomScrollView(
                    controller: _scroll,
                    physics: const AlwaysScrollableScrollPhysics(),
                    slivers: [
                      _section(_header()),
                      if (_items == null && _loading)
                        _section(const _Skeleton())
                      else if (_items == null && _error != null)
                        _section(_errorPanel(_error!))
                      else if (!_signedIn)
                        _section(
                          _panel(
                            icon: Icons.lock_outline_rounded,
                            title: 'Sign in to view notifications',
                            body:
                                'Your notifications will appear here after you sign in.',
                            action: TextButton(
                              onPressed: _signIn,
                              child: const CaptainText('Sign In'),
                            ),
                          ),
                        )
                      else ...[
                        _section(_banner()),
                        _section(_filters()),
                        _section(_summary()),
                        if (_error != null) _section(_errorPanel(_error!)),
                        if (rows.isEmpty)
                          _section(_empty())
                        else
                          SliverPadding(
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            sliver: SliverList.builder(
                              itemCount: rows.length,
                              itemBuilder: (context, index) =>
                                  switch (rows[index]) {
                                    final String group => Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                        2,
                                        6,
                                        2,
                                        10,
                                      ),
                                      child: Semantics(
                                        header: true,
                                        child: Text(
                                          group,
                                          style: const TextStyle(
                                            color: _ink,
                                            fontSize: 17,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ),
                                    ),
                                    final _Notification item => _tile(
                                      item,
                                      now,
                                    ),
                                    _ => const SizedBox.shrink(),
                                  },
                            ),
                          ),
                        if (matching.length > _limit)
                          _section(
                            OutlinedButton(
                              onPressed: () =>
                                  setState(() => _limit += _pageSize),
                              child: const CaptainText(
                                'Load more notifications',
                              ),
                            ),
                          ),
                      ],
                      const SliverToBoxAdapter(child: SizedBox(height: 16)),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _section(Widget widget) => SliverPadding(
    padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
    sliver: SliverToBoxAdapter(child: widget),
  );

  Widget _header() => Row(
    children: [
      const BackButton(color: _ink),
      const Expanded(
        child: CaptainText(
          'Notifications',
          style: TextStyle(
            color: _ink,
            fontSize: 27,
            fontWeight: FontWeight.w800,
          ),
        ),
      ),
      PopupMenuButton<String>(
        tooltip: context.tr('Notification actions'),
        onSelected: (action) {
          if (action == 'read') {
            _markAll();
          } else {
            Navigator.pushNamed(context, '/settings');
          }
        },
        itemBuilder: (_) => [
          PopupMenuItem(
            enabled: _canMarkAll,
            value: 'read',
            child: const CaptainText('Mark All as Read'),
          ),
          const PopupMenuItem(
            value: 'settings',
            child: CaptainText('Notification Settings'),
          ),
        ],
      ),
    ],
  );

  Widget _banner() => _Card(
    child: DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFFF5FCFF), Color(0xFFBCECF5)],
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const CaptainText(
                    'Stay Updated',
                    style: TextStyle(
                      color: _ink,
                      fontSize: 23,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 5),
                  const CaptainText(
                    'Never miss important updates about your rides and earnings.',
                    style: TextStyle(color: _muted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            TweenAnimationBuilder<double>(
              key: ValueKey(_items?.firstOrNull?.id),
              tween: Tween(begin: -.06, end: 0),
              duration: _duration(context),
              curve: Curves.easeOutBack,
              builder: (_, angle, child) =>
                  Transform.rotate(angle: angle, child: child),
              child: Badge(
                isLabelVisible: _unread > 0,
                label: Text(_unread > 99 ? '99+' : '$_unread'),
                child: const CircleAvatar(
                  radius: 26,
                  backgroundColor: _light,
                  foregroundColor: _navy,
                  child: Icon(Icons.notifications_rounded, size: 28),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );

  Widget _filters() {
    final categories = _items?.map((item) => item.category).toSet() ?? {};
    if (_filter case final _Category current) categories.add(current);
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final category in <_Category?>[
            null,
            ..._Category.values.where(categories.contains),
          ])
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: _chip(category),
            ),
        ],
      ),
    );
  }

  Widget _chip(_Category? category) {
    final count = category == null
        ? _unread
        : _items!
              .where((item) => item.unread && item.category == category)
              .length;
    final label = context.tr(category?.title ?? 'All');
    final selected = _filter == category;
    return ChoiceChip(
      label: Text(count == 0 ? label : '$label ($count)'),
      selected: selected,
      showCheckmark: false,
      selectedColor: _brand,
      chipAnimationStyle: ChipAnimationStyle(
        selectAnimation: AnimationStyle(duration: _duration(context)),
      ),
      backgroundColor: Colors.white,
      side: const BorderSide(color: _border),
      shape: const StadiumBorder(),
      labelStyle: TextStyle(
        color: selected ? Colors.white : _navy,
        fontWeight: FontWeight.w700,
      ),
      onSelected: (_) => _changeFilter(category),
    );
  }

  void _changeFilter(_Category? category) => setState(() {
    _filter = category;
    _limit = _pageSize;
  });

  Widget _summary() => Row(
    children: [
      Expanded(
        child: AnimatedSwitcher(
          duration: _duration(context),
          child: CaptainText(
            _unread == 1
                ? '1 unread notification'
                : '{count} unread notifications',
            key: ValueKey(_unread),
            values: {'count': '$_unread'},
            style: const TextStyle(color: _muted, fontWeight: FontWeight.w600),
          ),
        ),
      ),
      TextButton(
        onPressed: _canMarkAll ? _markAll : null,
        style: TextButton.styleFrom(foregroundColor: _navy),
        child: const CaptainText('Mark all as read'),
      ),
    ],
  );

  Widget _tile(_Notification item, DateTime now) {
    final theme = Theme.of(context);
    final reference = item.orderId ?? item.transactionId;
    final title = item.title ?? context.tr('Notification');
    return Padding(
      key: item.id == null ? null : ValueKey(item.id),
      padding: const EdgeInsets.only(bottom: 12),
      child: _Card(
        unread: item.unread,
        child: Semantics(
          label: item.unread ? context.tr('Unread notification') : null,
          child: ListTile(
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 8,
            ),
            leading: _CategoryIcon(item.category),
            title: Text(
              title,
              style: TextStyle(
                color: _ink,
                fontWeight: item.unread ? FontWeight.w800 : FontWeight.w600,
              ),
            ),
            subtitle: Padding(
              padding: const EdgeInsets.only(top: 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (item.body case final String body)
                    Text(
                      body,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: _muted),
                    ),
                  if (reference != null)
                    Text(reference, style: const TextStyle(color: _navy)),
                  const SizedBox(height: 3),
                  Text(
                    _relative(context, now, item.createdAt),
                    style: theme.textTheme.bodySmall?.copyWith(color: _muted),
                  ),
                ],
              ),
            ),
            trailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (item.unread)
                  const Icon(Icons.circle, size: 8, color: _brand),
                if (item.hasDestination)
                  const Icon(
                    Icons.chevron_right_rounded,
                    color: _navy,
                    size: 20,
                  ),
              ],
            ),
            onTap: _acting || _loading ? null : () => _open(item),
          ),
        ),
      ),
    );
  }

  Future<void> _details(
    _Notification item,
    Map<String, dynamic>? linked,
    bool unavailable,
  ) {
    final hasOrder = item.category == _Category.orders && linked != null;
    final hasPayment = item.category == _Category.payments && linked != null;
    final timestamp = item.createdAt;
    return showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (sheet) => SafeArea(
        top: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _CategoryIcon(item.category),
              const SizedBox(height: 12),
              Text(
                item.title ?? sheet.tr('Notification'),
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: _ink,
                ),
              ),
              if (item.body case final String body) ...[
                const SizedBox(height: 8),
                SelectableText(body),
              ],
              const SizedBox(height: 12),
              Text(
                timestamp == null
                    ? sheet.tr('Date unavailable')
                    : _fullDate(sheet, timestamp),
                style: const TextStyle(color: _muted),
              ),
              if (unavailable) ...[
                const SizedBox(height: 12),
                const CaptainText('The linked record is no longer available.'),
              ],
              if (hasOrder) ...[
                const SizedBox(height: 12),
                CaptainText('Order {id}', values: {'id': '${linked['id']}'}),
                Text('${linked['status'] ?? ''}'.replaceAll('_', ' ')),
              ],
              if (hasPayment) ...[
                const SizedBox(height: 12),
                CaptainText(
                  'Transaction {id}',
                  values: {'id': '${linked['id']}'},
                ),
                if (linked['amountPaise'] case final int paise)
                  Text(
                    _inr(sheet, paise),
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
              ],
              if (hasPayment || hasOrder && item.orderId == _api.currentOrderId)
                TextButton(
                  onPressed: () {
                    Navigator.pop(sheet);
                    Navigator.pushNamed(
                      context,
                      hasPayment ? '/wallet' : '/order_details',
                    );
                  },
                  child: CaptainText(
                    hasPayment ? 'View Wallet' : 'View Delivery Task',
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _signIn() =>
      Navigator.of(context).pushNamedAndRemoveUntil('/login', (_) => false);

  Widget _empty() => _panel(
    icon: Icons.notifications_off_outlined,
    title: _filter == null
        ? 'No Notifications Yet'
        : 'No notifications in this category.',
    body: _filter == null
        ? "You're all caught up, Captain! Important updates will appear here."
        : null,
    action: _filter == null
        ? null
        : TextButton(
            onPressed: () => _changeFilter(null),
            child: const CaptainText('View All'),
          ),
  );

  Widget _errorPanel(Object error) {
    final kind = switch (error) {
      CaptainApiException(statusCode: 401) => CaptainErrorKind.sessionExpired,
      CaptainApiException(statusCode: 403) => CaptainErrorKind.permissionDenied,
      CaptainApiException(isNetwork: true) => CaptainErrorKind.network,
      CaptainApiException(statusCode: final code) when (code ?? 0) >= 500 =>
        CaptainErrorKind.server,
      _ => CaptainErrorKind.applicationCrash,
    };
    return _panel(
      icon: Icons.error_outline_rounded,
      title: kind == CaptainErrorKind.permissionDenied
          ? 'Permission denied'
          : kind.title,
      body: kind == CaptainErrorKind.permissionDenied
          ? 'Your account could not access notifications.'
          : kind.description,
      action: TextButton(
        onPressed: kind == CaptainErrorKind.sessionExpired ? _signIn : _load,
        child: CaptainText(
          kind == CaptainErrorKind.sessionExpired ? 'Sign In' : 'Try Again',
        ),
      ),
    );
  }

  Widget _panel({
    required String title,
    String? body,
    IconData? icon,
    Widget? action,
  }) => _Card(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          if (icon != null)
            CircleAvatar(
              radius: 28,
              backgroundColor: _light,
              foregroundColor: _navy,
              child: Icon(icon),
            ),
          const SizedBox(height: 10),
          CaptainText(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: _ink,
              fontWeight: FontWeight.w800,
              fontSize: 18,
            ),
          ),
          if (body != null) ...[
            const SizedBox(height: 6),
            CaptainText(
              body,
              textAlign: TextAlign.center,
              style: const TextStyle(color: _muted),
            ),
          ],
          if (action != null) action,
        ],
      ),
    ),
  );
}

class _Card extends StatelessWidget {
  const _Card({required this.child, this.unread = false});
  final Widget child;
  final bool unread;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(18),
      boxShadow: const [
        BoxShadow(
          color: Color(0x130084A1),
          blurRadius: 12,
          offset: Offset(0, 4),
        ),
      ],
    ),
    child: Material(
      color: unread ? _light : Colors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: BorderSide(
          color: unread ? const Color(0xFFB7E4ED) : Colors.transparent,
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: child,
    ),
  );
}

class _CategoryIcon extends StatelessWidget {
  const _CategoryIcon(this.category);
  final _Category category;

  @override
  Widget build(BuildContext context) => Container(
    height: 42,
    width: 42,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      color: category.color.withValues(alpha: .08),
      borderRadius: BorderRadius.circular(12),
    ),
    child: Icon(category.icon, color: category.color, size: 23),
  );
}

class _Skeleton extends StatelessWidget {
  const _Skeleton();

  @override
  Widget build(BuildContext context) => Semantics(
    label: context.tr('Loading notifications'),
    child: Column(
      children: [
        const ExcludeSemantics(child: BikeLoader()),
        for (final height in [104.0, 44.0, 84.0, 84.0, 84.0])
          Container(
            height: height,
            margin: const EdgeInsets.only(bottom: 12),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              color: _light,
            ),
          ),
      ],
    ),
  );
}

String _group(BuildContext context, DateTime now, DateTime? date) {
  if (date == null) return context.tr('Date unavailable');
  final today = DateTime(now.year, now.month, now.day);
  final yesterday = DateTime(now.year, now.month, now.day - 1);
  final monday = DateTime(now.year, now.month, now.day - now.weekday + 1);
  final day = DateTime(date.year, date.month, date.day);
  if (day == today) return context.tr('Today');
  if (day == yesterday) return context.tr('Yesterday');
  if (!day.isBefore(monday) && day.isBefore(today)) {
    return context.tr('This Week');
  }
  return MaterialLocalizations.of(context).formatCompactDate(day);
}

String _relative(BuildContext context, DateTime now, DateTime? date) {
  if (date == null) return context.tr('Date unavailable');
  final elapsed = now.difference(date);
  if (!elapsed.isNegative && elapsed.inMinutes < 1) {
    return context.tr('Just now');
  }
  if (!elapsed.isNegative && elapsed.inHours < 1) {
    return context.tr('{count} min ago', {'count': '${elapsed.inMinutes}'});
  }
  final group = _group(context, now, date);
  if (group == context.tr('Yesterday')) return group;
  if (group == context.tr('Today') && elapsed.inHours >= 1) {
    return elapsed.inHours == 1
        ? context.tr('1 hour ago')
        : context.tr('{count} hours ago', {'count': '${elapsed.inHours}'});
  }
  return MaterialLocalizations.of(context).formatCompactDate(date);
}

String _fullDate(BuildContext context, DateTime date) {
  final locale = MaterialLocalizations.of(context);
  return '${locale.formatFullDate(date)}, ${locale.formatTimeOfDay(TimeOfDay.fromDateTime(date))}';
}

String _inr(BuildContext context, int paise) {
  final amount = paise.abs();
  final rupees = MaterialLocalizations.of(context).formatDecimal(amount ~/ 100);
  return '${paise < 0 ? '−' : ''}₹$rupees.${(amount % 100).toString().padLeft(2, '0')}';
}
