import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/app_palette.dart';
import '../../core/widgets/auth_brand.dart';
import '../../core/captain_api.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController();
  final _otp = TextEditingController();
  final _form = GlobalKey<FormState>();
  bool _existing = false;
  bool _sent = false;
  bool _busy = false;
  String? _developmentCode;
  String? _error;
  final _api = CaptainApi.instance;

  @override
  void dispose() {
    _phone.dispose();
    _otp.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy || !_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      if (!_sent) {
        final code = await _api.sendOtp(_phone.text.trim());
        if (mounted) {
          setState(() {
            _sent = true;
            _developmentCode = code;
          });
        }
      } else {
        await _api.verifyOtp(_phone.text.trim(), _otp.text.trim());
        if (mounted) {
          Navigator.of(
            context,
          ).pushReplacementNamed(_existing ? '/dashboard' : '/registration');
        }
      }
    } catch (error) {
      if (mounted) setState(() => _error = error.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) {
          return SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: constraints.maxHeight),
              child: CustomPaint(
                painter: const _LoginBackdrop(),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 430),
                    child: Form(
                      key: _form,
                      child: Column(
                        children: [
                          const SizedBox(height: 22),
                          const AuthBrand(),
                          const SizedBox(height: 18),
                          SizedBox(
                            height: math.min(constraints.maxWidth * .51, 200),
                            width: double.infinity,
                            child: ShaderMask(
                              blendMode: BlendMode.dstIn,
                              shaderCallback: (rect) => const LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: [
                                  Colors.transparent,
                                  Colors.white,
                                  Colors.white,
                                  Colors.transparent,
                                ],
                                stops: [0, .08, .85, 1],
                              ).createShader(rect),
                              child: Image.asset(
                                'assets/images/login/captain_phone.png',
                                fit: BoxFit.cover,
                                semanticLabel:
                                    'Captain checking delivery requests on his phone',
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            _sent
                                ? 'Verify your number'
                                : _existing
                                ? 'Welcome Back'
                                : 'Get Started',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 34,
                              fontWeight: FontWeight.w800,
                              color: AppPalette.ink,
                              letterSpacing: -.8,
                            ),
                          ),
                          Align(
                            alignment: const Alignment(.3, 0),
                            child: Container(
                              width: 66,
                              height: 3,
                              decoration: BoxDecoration(
                                color: AppPalette.mint,
                                borderRadius: BorderRadius.circular(5),
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            _sent
                                ? 'Enter the 6-digit code sent to\n${_phone.text.trim()}'
                                : _existing
                                ? 'Enter your mobile number to\nsign in to your Captain account'
                                : 'Enter your mobile number to\ncreate your Captain account',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: AppPalette.navy,
                              fontSize: 18,
                              height: 1.25,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(20, 24, 20, 0),
                            child: Column(
                              children: [
                                TextFormField(
                                  controller: _sent ? _otp : _phone,
                                  key: ValueKey(_sent),
                                  enabled: !_busy,
                                  keyboardType: TextInputType.phone,
                                  autofillHints: [
                                    _sent
                                        ? AutofillHints.oneTimeCode
                                        : AutofillHints.telephoneNumber,
                                  ],
                                  inputFormatters: _sent
                                      ? [
                                          FilteringTextInputFormatter
                                              .digitsOnly,
                                          LengthLimitingTextInputFormatter(6),
                                        ]
                                      : [
                                          FilteringTextInputFormatter.allow(
                                            RegExp(r'[0-9+ ]'),
                                          ),
                                          LengthLimitingTextInputFormatter(18),
                                        ],
                                  validator: (value) {
                                    final text = (value ?? '').replaceAll(
                                      ' ',
                                      '',
                                    );
                                    if (_sent) {
                                      return RegExp(r'^\d{6}$').hasMatch(text)
                                          ? null
                                          : 'Enter the 6-digit OTP';
                                    }
                                    return RegExp(
                                          r'^\+?[0-9]{10,15}$',
                                        ).hasMatch(text)
                                        ? null
                                        : 'Enter a valid mobile number';
                                  },
                                  onFieldSubmitted: (_) => _submit(),
                                  decoration: InputDecoration(
                                    hintText: _sent
                                        ? '6-digit OTP'
                                        : 'Mobile number',
                                    prefixIcon: Icon(
                                      _sent
                                          ? Icons.password_rounded
                                          : Icons.phone_android,
                                      color: AppPalette.navy,
                                    ),
                                    filled: true,
                                    fillColor: Colors.white,
                                    contentPadding: const EdgeInsets.symmetric(
                                      horizontal: 18,
                                      vertical: 18,
                                    ),
                                    enabledBorder: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(18),
                                      borderSide: const BorderSide(
                                        color: AppPalette.cyan,
                                        width: 1.4,
                                      ),
                                    ),
                                    focusedBorder: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(18),
                                      borderSide: const BorderSide(
                                        color: AppPalette.cyan,
                                        width: 2,
                                      ),
                                    ),
                                    border: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(18),
                                    ),
                                  ),
                                ),
                                if (_developmentCode != null)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 10),
                                    child: Text(
                                      'Development OTP: $_developmentCode',
                                      style: const TextStyle(
                                        color: AppPalette.navy,
                                      ),
                                    ),
                                  ),
                                if (_error != null)
                                  Padding(
                                    padding: const EdgeInsets.only(top: 10),
                                    child: Text(
                                      _error!,
                                      textAlign: TextAlign.center,
                                      style: TextStyle(
                                        color: Theme.of(
                                          context,
                                        ).colorScheme.error,
                                      ),
                                    ),
                                  ),
                                const SizedBox(height: 28),
                                SizedBox(
                                  width: double.infinity,
                                  height: 56,
                                  child: Material(
                                    color: AppPalette.navy,
                                    borderRadius: BorderRadius.circular(19),
                                    clipBehavior: Clip.antiAlias,
                                    child: InkWell(
                                      onTap: _busy ? null : _submit,
                                      child: Stack(
                                        children: [
                                          const Positioned.fill(
                                            child: CustomPaint(
                                              painter: _ButtonWave(),
                                            ),
                                          ),
                                          Center(
                                            child: _busy
                                                ? const SizedBox(
                                                    width: 23,
                                                    height: 23,
                                                    child:
                                                        CircularProgressIndicator(
                                                          strokeWidth: 2,
                                                          color: Colors.white,
                                                        ),
                                                  )
                                                : Text(
                                                    _sent
                                                        ? 'Verify & Continue'
                                                        : 'Send OTP',
                                                    style: const TextStyle(
                                                      color: Colors.white,
                                                      fontSize: 20,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                    ),
                                                  ),
                                          ),
                                          if (!_busy)
                                            const Positioned(
                                              right: 24,
                                              top: 0,
                                              bottom: 0,
                                              child: Icon(
                                                Icons.arrow_forward,
                                                color: Colors.white,
                                              ),
                                            ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                                if (_sent)
                                  TextButton(
                                    onPressed: _busy
                                        ? null
                                        : () => setState(() {
                                            _sent = false;
                                            _otp.clear();
                                            _developmentCode = null;
                                            _error = null;
                                          }),
                                    child: const Text('Change mobile number'),
                                  ),
                                const SizedBox(height: 22),
                                Row(
                                  children: [
                                    const SizedBox(width: 40),
                                    Expanded(
                                      child: Divider(
                                        color: AppPalette.cyan.withValues(
                                          alpha: .3,
                                        ),
                                      ),
                                    ),
                                    const Padding(
                                      padding: EdgeInsets.symmetric(
                                        horizontal: 10,
                                      ),
                                      child: CircleAvatar(
                                        radius: 15,
                                        backgroundColor: AppPalette.surface,
                                        child: Text(
                                          'or',
                                          style: TextStyle(
                                            color: AppPalette.navy,
                                            fontSize: 14,
                                          ),
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      child: Divider(
                                        color: AppPalette.cyan.withValues(
                                          alpha: .3,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 40),
                                  ],
                                ),
                                const SizedBox(height: 16),
                                OutlinedButton(
                                  onPressed: _busy
                                      ? null
                                      : () => setState(() {
                                          _existing = !_existing;
                                          _sent = false;
                                          _otp.clear();
                                          _error = null;
                                          _developmentCode = null;
                                        }),
                                  style: OutlinedButton.styleFrom(
                                    side: BorderSide(
                                      color: AppPalette.cyan.withValues(
                                        alpha: .35,
                                      ),
                                    ),
                                    minimumSize: const Size(
                                      double.infinity,
                                      46,
                                    ),
                                    shape: const StadiumBorder(),
                                  ),
                                  child: Wrap(
                                    alignment: WrapAlignment.center,
                                    crossAxisAlignment:
                                        WrapCrossAlignment.center,
                                    spacing: 8,
                                    children: [
                                      const Icon(
                                        Icons.person_add_alt_outlined,
                                        size: 25,
                                      ),
                                      Text(
                                        _existing
                                            ? 'New to MediRoute?'
                                            : 'Already have an account?',
                                        style: const TextStyle(
                                          color: AppPalette.ink,
                                        ),
                                      ),
                                      Text(
                                        _existing ? 'Sign up' : 'Login',
                                        style: const TextStyle(
                                          color: AppPalette.cyan,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 90),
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
          );
        },
      ),
    ),
  );
}

class _LoginBackdrop extends CustomPainter {
  const _LoginBackdrop();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    canvas.drawRect(
      Offset.zero & size,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, AppPalette.surface, Colors.white],
        ).createShader(Offset.zero & size),
    );
    final mint = Path()
      ..moveTo(0, h - 61)
      ..cubicTo(w * .23, h - 95, w * .38, h + 49, w, h - 57)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(mint, Paint()..color = AppPalette.mint);
    final navy = Path()
      ..moveTo(0, h - 40)
      ..cubicTo(w * .18, h - 84, w * .38, h, w * .71, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(navy, Paint()..color = AppPalette.navy);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _ButtonWave extends CustomPainter {
  const _ButtonWave();
  @override
  void paint(Canvas canvas, Size size) {
    final p = Path()
      ..moveTo(size.width, 0)
      ..quadraticBezierTo(
        size.width - 8,
        size.height * .8,
        size.width * .66,
        size.height,
      )
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(p, Paint()..color = AppPalette.cyan);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
