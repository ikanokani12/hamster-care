import 'package:flutter/material.dart';
import 'package:uuid/uuid.dart';
import '../models/hamster.dart';
import '../models/care_record.dart';
import '../services/firestore_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with TickerProviderStateMixin {
  final _fs = FirestoreService();
  Hamster? _hamster;
  CareRecord? _today;
  int _recordDays = 0;
  bool _loading = true;
  final List<_HeartParticle> _hearts = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    _hamster = await _fs.getHamster();
    if (_hamster == null) return;
    final now = DateTime.now();
    final dk = _dateKey(now);
    _today = await _fs.getCareByDate(_hamster!.id, dk);
    _today ??= CareRecord(id: const Uuid().v4(), date: now);
    _recordDays = await _fs.countCareDays(_hamster!.id);
    if (mounted) setState(() => _loading = false);
  }

  String _dateKey(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  Future<void> _toggle(String field) async {
    setState(() {
      switch (field) {
        case 'morning': _today!.morningFood = !_today!.morningFood;
        case 'water': _today!.water = !_today!.water;
        case 'evening': _today!.eveningFood = !_today!.eveningFood;
        case 'interaction': _today!.interaction = !_today!.interaction;
        case 'cage': _today!.cageCheck = !_today!.cageCheck;
      }
    });
    await _fs.saveCare(_hamster!.id, _today!);
  }

  void _giveTreat(String treat) {
    setState(() {
      _hearts.add(_HeartParticle(
        key: UniqueKey(),
        onDone: () => setState(() => _hearts.removeWhere((h) => h.treat == treat && _hearts.indexOf(h) == _hearts.indexWhere((x) => x.treat == treat))),
        treat: treat,
      ));
    });
    if (!(_today?.treatsGiven.contains(treat) ?? false)) {
      setState(() => _today?.treatsGiven.add(treat));
      _fs.saveCare(_hamster!.id, _today!);
    }
  }

  Future<void> _addTreat() async {
    final c = TextEditingController();
    final v = await showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Text('好物を追加'),
        content: TextField(controller: c, decoration: const InputDecoration(hintText: '例: ブロッコリー'), autofocus: true),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('キャンセル')),
          TextButton(onPressed: () => Navigator.pop(context, c.text), child: const Text('追加')),
        ],
      ),
    );
    if (v != null && v.isNotEmpty) {
      setState(() => _hamster!.treats.add(v));
      await _fs.saveHamster(_hamster!);
    }
  }

  Future<void> _deleteTreat(int i) async {
    setState(() => _hamster!.treats.removeAt(i));
    await _fs.saveHamster(_hamster!);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator(color: Color(0xFFB5651D)));
    if (_hamster == null) return const Center(child: Text('ハムスターが登録されていません'));

    final checks = [
      ('朝のごはん', '☀️', _today!.morningFood, 'morning'),
      ('お水の交換', '💧', _today!.water, 'water'),
      ('夜のごはん', '🌙', _today!.eveningFood, 'evening'),
      ('触れ合い', '🫶', _today!.interaction, 'interaction'),
      ('ケージ確認', '🏠', _today!.cageCheck, 'cage'),
    ];

    return Scaffold(
      backgroundColor: const Color(0xFFF5EFE6),
      body: Stack(
        children: [
          SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Header
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'こんにちは、${_hamster!.name}ちゃん！',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFFB5651D)),
                        ),
                        IconButton(icon: const Icon(Icons.settings_outlined), onPressed: _showSettings),
                      ],
                    ),
                  ),

                  // Avatar card
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: const Color(0xFFFAEDD6),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 24),
                    child: Column(
                      children: [
                        Stack(
                          children: [
                            CircleAvatar(
                              radius: 56,
                              backgroundColor: Colors.white,
                              backgroundImage: _hamster!.avatarUrl != null
                                  ? NetworkImage(_hamster!.avatarUrl!)
                                  : null,
                              child: _hamster!.avatarUrl == null
                                  ? const Text('🐹', style: TextStyle(fontSize: 56))
                                  : null,
                            ),
                            Positioned(
                              bottom: 0, right: 0,
                              child: Container(
                                decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                                child: IconButton(
                                  icon: const Icon(Icons.camera_alt, size: 18),
                                  onPressed: () {},
                                  padding: const EdgeInsets.all(6),
                                  constraints: const BoxConstraints(),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(_hamster!.name,
                            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                        const SizedBox(height: 4),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.7),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(_hamster!.breed, style: const TextStyle(fontSize: 13, color: Colors.brown)),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 16),

                  // Care checklist
                  Card(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    elevation: 0,
                    color: Colors.white,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Row(children: [
                                Text('🍃', style: TextStyle(fontSize: 18)),
                                SizedBox(width: 8),
                                Text('今日のお世話', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                              ]),
                              Text('${_today!.checkedCount}/5',
                                  style: const TextStyle(color: Color(0xFFB5651D), fontWeight: FontWeight.bold)),
                            ],
                          ),
                          const Divider(height: 20),
                          ...checks.map((c) => ListTile(
                            dense: true,
                            contentPadding: EdgeInsets.zero,
                            leading: Text(c.$2, style: const TextStyle(fontSize: 20)),
                            title: Text(c.$1),
                            trailing: GestureDetector(
                              onTap: () => _toggle(c.$4),
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 200),
                                width: 24, height: 24,
                                decoration: BoxDecoration(
                                  color: c.$3 ? const Color(0xFFB5651D) : Colors.transparent,
                                  border: Border.all(color: c.$3 ? const Color(0xFFB5651D) : Colors.grey.shade400),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: c.$3 ? const Icon(Icons.check, size: 16, color: Colors.white) : null,
                              ),
                            ),
                          )),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 16),

                  // Treats
                  Card(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                    elevation: 0,
                    color: Colors.white,
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Row(children: [
                                Icon(Icons.favorite_outline, color: Colors.pinkAccent, size: 18),
                                SizedBox(width: 8),
                                Text('好物をあげる', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                              ]),
                              TextButton.icon(
                                onPressed: _addTreat,
                                icon: const Icon(Icons.add, size: 16),
                                label: const Text('追加'),
                                style: TextButton.styleFrom(foregroundColor: const Color(0xFFB5651D)),
                              ),
                            ],
                          ),
                          Wrap(
                            spacing: 8, runSpacing: 8,
                            children: _hamster!.treats.asMap().entries.map((e) {
                              return GestureDetector(
                                onTap: () => _giveTreat(e.value),
                                onLongPress: () => _deleteTreat(e.key),
                                child: Chip(
                                  label: Text(e.value),
                                  backgroundColor: const Color(0xFFFAEDD6),
                                ),
                              );
                            }).toList(),
                          ),
                          const SizedBox(height: 4),
                          const Text('タップであげる・長押しで削除', style: TextStyle(fontSize: 11, color: Colors.grey)),
                        ],
                      ),
                    ),
                  ),

                  const SizedBox(height: 16),

                  // Stats
                  Row(
                    children: [
                      _StatCard(
                        icon: '⚖️',
                        label: '最新体重',
                        value: _hamster!.latestWeight != null ? '${_hamster!.latestWeight}g' : '未記録',
                        valueColor: _hamster!.latestWeight != null ? Colors.green : Colors.grey,
                      ),
                      const SizedBox(width: 12),
                      _StatCard(
                        icon: '📅',
                        label: '記録日数',
                        value: '$_recordDays 日',
                        valueColor: Colors.blue,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),

          // Heart particles
          ..._hearts,
        ],
      ),
    );
  }

  void _showSettings() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (_) => _SettingsSheet(hamster: _hamster!, onSaved: (h) {
        setState(() => _hamster = h);
      }),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String icon;
  final String label;
  final String value;
  final Color valueColor;

  const _StatCard({required this.icon, required this.label, required this.value, required this.valueColor});

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Card(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        elevation: 0,
        color: Colors.white,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(icon, style: const TextStyle(fontSize: 24)),
              const SizedBox(height: 4),
              Text(label, style: const TextStyle(fontSize: 12, color: Colors.grey)),
              Text(value, style: TextStyle(fontWeight: FontWeight.bold, color: valueColor)),
            ],
          ),
        ),
      ),
    );
  }
}

class _HeartParticle extends StatefulWidget {
  final VoidCallback onDone;
  final String treat;

  const _HeartParticle({super.key, required this.onDone, required this.treat});

  @override
  State<_HeartParticle> createState() => _HeartParticleState();
}

class _HeartParticleState extends State<_HeartParticle> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;
  late Animation<double> _y;
  late Animation<double> _opacity;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(duration: const Duration(milliseconds: 1200), vsync: this);
    _y = Tween<double>(begin: 0, end: -120).animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeOut));
    _opacity = Tween<double>(begin: 1, end: 0).animate(CurvedAnimation(parent: _ctrl, curve: const Interval(0.5, 1.0)));
    _ctrl.forward().then((_) => widget.onDone());
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Positioned(
      bottom: 200,
      left: MediaQuery.of(context).size.width / 2,
      child: AnimatedBuilder(
        animation: _ctrl,
        builder: (_, __) => Transform.translate(
          offset: Offset(0, _y.value),
          child: Opacity(
            opacity: _opacity.value,
            child: const Text('❤️', style: TextStyle(fontSize: 32)),
          ),
        ),
      ),
    );
  }
}

class _SettingsSheet extends StatefulWidget {
  final Hamster hamster;
  final Function(Hamster) onSaved;
  const _SettingsSheet({required this.hamster, required this.onSaved});

  @override
  State<_SettingsSheet> createState() => _SettingsSheetState();
}

class _SettingsSheetState extends State<_SettingsSheet> {
  late TextEditingController _nameCtrl;
  late String _breed;

  @override
  void initState() {
    super.initState();
    _nameCtrl = TextEditingController(text: widget.hamster.name);
    _breed = widget.hamster.breed;
  }

  Future<void> _save() async {
    widget.hamster.name = _nameCtrl.text.trim().isNotEmpty ? _nameCtrl.text.trim() : widget.hamster.name;
    widget.hamster.breed = _breed;
    await FirestoreService().saveHamster(widget.hamster);
    widget.onSaved(widget.hamster);
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(24, 24, 24, MediaQuery.of(context).viewInsets.bottom + 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('設定', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 16),
          TextField(
            controller: _nameCtrl,
            decoration: InputDecoration(
              labelText: '名前',
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
            ),
          ),
          const SizedBox(height: 16),
          const Text('品種', style: TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8, runSpacing: 8,
            children: hamsterBreeds.map((b) {
              final sel = _breed == b;
              return GestureDetector(
                onTap: () => setState(() => _breed = b),
                child: Chip(
                  label: Text(b),
                  backgroundColor: sel ? const Color(0xFFB5651D) : null,
                  labelStyle: TextStyle(color: sel ? Colors.white : null),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton(
              onPressed: _save,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFB5651D),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
              child: const Text('保存'),
            ),
          ),
        ],
      ),
    );
  }
}
