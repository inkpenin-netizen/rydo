import 'package:flutter/material.dart';
import '../../core/app_palette.dart';
import '../../core/captain_api.dart';
import '../../core/widgets/auth_brand.dart';

class RegistrationScreen extends StatefulWidget {
  const RegistrationScreen({super.key});
  @override
  State<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends State<RegistrationScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _otherCity = TextEditingController();
  String? _city;
  String? _error;
  bool _saving = false;
  static const _cities = [
    'Chennai',
    'Bengaluru',
    'Hyderabad',
    'Mumbai',
    'Delhi',
    'Pune',
    'Coimbatore',
    'Other',
  ];

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _otherCity.dispose();
    super.dispose();
  }

  Future<void> _continue() async {
    if (_saving || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await CaptainApi.instance.request('PATCH', '/captain/me', {
        'name': _name.text.trim(),
        'email': _email.text.trim(),
        'city': _city == 'Other' ? _otherCity.text.trim() : _city,
      });
      if (mounted) Navigator.of(context).pushNamed('/kyc');
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  InputDecoration _decoration(String hint, IconData icon) => InputDecoration(
    hintText: hint,
    filled: true,
    fillColor: Colors.white,
    contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 15),
    prefixIcon: Padding(
      padding: const EdgeInsets.all(8),
      child: Container(
        width: 40,
        decoration: BoxDecoration(
          color: const Color(0xFFE2F7FC),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: AppPalette.navy, size: 26),
      ),
    ),
    enabledBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(17),
      borderSide: BorderSide(color: AppPalette.cyan.withValues(alpha: .4)),
    ),
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(17),
      borderSide: const BorderSide(color: AppPalette.cyan, width: 2),
    ),
    border: OutlineInputBorder(borderRadius: BorderRadius.circular(17)),
  );

  Widget _field(Widget child) => Container(
    margin: const EdgeInsets.only(bottom: 14),
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(17),
      boxShadow: [
        BoxShadow(
          color: AppPalette.cyan.withValues(alpha: .10),
          blurRadius: 7,
          offset: const Offset(0, 3),
        ),
      ],
    ),
    child: child,
  );

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) => SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topRight,
                  end: Alignment.bottomLeft,
                  colors: [AppPalette.surface, Colors.white, Colors.white],
                ),
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: Form(
                    key: _form,
                    child: Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(14, 14, 14, 0),
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              const SizedBox(
                                height: 46,
                                width: double.infinity,
                                child: Padding(
                                  padding: EdgeInsets.only(right: 45),
                                  child: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: AuthBrand(),
                                  ),
                                ),
                              ),
                              Align(
                                alignment: Alignment.centerRight,
                                child: SizedBox(
                                  width: 43,
                                  height: 43,
                                  child: IconButton.outlined(
                                    tooltip: 'Back',
                                    onPressed: _saving
                                        ? null
                                        : () {
                                            if (Navigator.of(
                                              context,
                                            ).canPop()) {
                                              Navigator.of(context).pop();
                                            } else {
                                              Navigator.of(
                                                context,
                                              ).pushReplacementNamed('/login');
                                            }
                                          },
                                    style: IconButton.styleFrom(
                                      backgroundColor: Colors.white,
                                      foregroundColor: AppPalette.navy,
                                      side: BorderSide(
                                        color: AppPalette.cyan.withValues(
                                          alpha: .4,
                                        ),
                                      ),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(14),
                                      ),
                                    ),
                                    icon: const Icon(Icons.arrow_back),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        ClipPath(
                          clipper: _HeroWave(),
                          child: SizedBox(
                            height: (constraints.maxWidth * .47).clamp(
                              150.0,
                              200.0,
                            ),
                            width: double.infinity,
                            child: Image.asset(
                              'assets/images/registration/captain_account.png',
                              fit: BoxFit.cover,
                              alignment: Alignment.topCenter,
                              semanticLabel:
                                  'Captain holding a phone and giving a thumbs up',
                            ),
                          ),
                        ),
                        const SizedBox(height: 5),
                        const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 20),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              'Create Your Account',
                              style: TextStyle(
                                color: AppPalette.ink,
                                fontSize: 32,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -.7,
                              ),
                            ),
                          ),
                        ),
                        Align(
                          alignment: const Alignment(.55, 0),
                          child: Container(
                            width: 95,
                            height: 3,
                            margin: const EdgeInsets.only(top: 4),
                            decoration: BoxDecoration(
                              color: AppPalette.cyan,
                              borderRadius: BorderRadius.circular(5),
                            ),
                          ),
                        ),
                        const Padding(
                          padding: EdgeInsets.fromLTRB(20, 12, 20, 0),
                          child: Text(
                            'Add your basic details to get started\nas a Captain',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: AppPalette.navy,
                              fontSize: 18,
                              height: 1.25,
                            ),
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(15, 18, 15, 35),
                          child: Column(
                            children: [
                              _field(
                                TextFormField(
                                  controller: _name,
                                  enabled: !_saving,
                                  textCapitalization: TextCapitalization.words,
                                  autofillHints: const [AutofillHints.name],
                                  textInputAction: TextInputAction.next,
                                  decoration: _decoration(
                                    'Full name',
                                    Icons.person_outline,
                                  ),
                                  validator: (v) => (v?.trim().length ?? 0) >= 2
                                      ? null
                                      : 'Enter your full name',
                                ),
                              ),
                              _field(
                                TextFormField(
                                  controller: _email,
                                  enabled: !_saving,
                                  keyboardType: TextInputType.emailAddress,
                                  autofillHints: const [AutofillHints.email],
                                  textInputAction: TextInputAction.next,
                                  decoration: _decoration(
                                    'Email address',
                                    Icons.mail_outline,
                                  ),
                                  validator: (v) =>
                                      RegExp(
                                        r'^[^\s@]+@[^\s@]+\.[^\s@]+$',
                                      ).hasMatch(v?.trim() ?? '')
                                      ? null
                                      : 'Enter a valid email address',
                                ),
                              ),
                              _field(
                                DropdownButtonFormField<String>(
                                  initialValue: _city,
                                  isExpanded: true,
                                  icon: const Icon(
                                    Icons.keyboard_arrow_down,
                                    color: AppPalette.navy,
                                  ),
                                  decoration: _decoration(
                                    'City',
                                    Icons.location_on_outlined,
                                  ),
                                  hint: const Text('City'),
                                  items: _cities
                                      .map(
                                        (city) => DropdownMenuItem(
                                          value: city,
                                          child: Text(city),
                                        ),
                                      )
                                      .toList(),
                                  onChanged: _saving
                                      ? null
                                      : (value) =>
                                            setState(() => _city = value),
                                  validator: (v) =>
                                      v == null ? 'Select your city' : null,
                                ),
                              ),
                              if (_city == 'Other')
                                _field(
                                  TextFormField(
                                    controller: _otherCity,
                                    enabled: !_saving,
                                    decoration: _decoration(
                                      'Enter your city',
                                      Icons.location_city,
                                    ),
                                    validator: (v) =>
                                        (v?.trim().length ?? 0) >= 2
                                        ? null
                                        : 'Enter your city',
                                  ),
                                ),
                              if (_error != null)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 12),
                                  child: Text(
                                    _error!,
                                    style: TextStyle(
                                      color: Theme.of(
                                        context,
                                      ).colorScheme.error,
                                    ),
                                  ),
                                ),
                              const SizedBox(height: 22),
                              SizedBox(
                                width: double.infinity,
                                height: 57,
                                child: DecoratedBox(
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(18),
                                    boxShadow: [
                                      BoxShadow(
                                        color: AppPalette.cyan.withValues(
                                          alpha: .2,
                                        ),
                                        blurRadius: 12,
                                        offset: const Offset(0, 5),
                                      ),
                                    ],
                                  ),
                                  child: Material(
                                    color: AppPalette.navy,
                                    borderRadius: BorderRadius.circular(18),
                                    clipBehavior: Clip.antiAlias,
                                    child: InkWell(
                                      onTap: _saving ? null : _continue,
                                      child: Stack(
                                        children: [
                                          const Positioned.fill(
                                            child: CustomPaint(
                                              painter: _ContinueWave(),
                                            ),
                                          ),
                                          Center(
                                            child: _saving
                                                ? const SizedBox(
                                                    width: 24,
                                                    height: 24,
                                                    child:
                                                        CircularProgressIndicator(
                                                          color: Colors.white,
                                                          strokeWidth: 2,
                                                        ),
                                                  )
                                                : const Text(
                                                    'Continue',
                                                    style: TextStyle(
                                                      color: Colors.white,
                                                      fontSize: 21,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                    ),
                                                  ),
                                          ),
                                          if (!_saving)
                                            const Positioned(
                                              right: 22,
                                              top: 0,
                                              bottom: 0,
                                              child: Icon(
                                                Icons.arrow_forward,
                                                color: Colors.white,
                                                size: 28,
                                              ),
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
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class _HeroWave extends CustomClipper<Path> {
  @override
  Path getClip(Size size) => Path()
    ..lineTo(0, size.height * .78)
    ..cubicTo(
      size.width * .5,
      size.height * 1.2,
      size.width * .65,
      size.height * .61,
      size.width,
      size.height * .79,
    )
    ..lineTo(size.width, 0)
    ..close();
  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

class _ContinueWave extends CustomPainter {
  const _ContinueWave();
  @override
  void paint(Canvas canvas, Size size) {
    final p = Path()
      ..moveTo(size.width, 0)
      ..quadraticBezierTo(
        size.width - 13,
        size.height * .9,
        size.width * .74,
        size.height * .82,
      )
      ..quadraticBezierTo(
        size.width * .67,
        size.height * .82,
        size.width * .62,
        size.height,
      )
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(p, Paint()..color = AppPalette.cyan);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
