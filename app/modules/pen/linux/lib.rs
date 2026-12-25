// 開発用。クラウドの Linux で画面を確かめるために、マウスの左ボタンをペンの代わりにする。
// 下書き（PencilKit）と、指の操作はない。
use super::api::pen_canvas::{Events, Implementation, Props};
use exact_linux::desktop::views::gtk::{self, prelude::*};
use std::{cell::RefCell, rc::Rc};

type Points = Rc<RefCell<Vec<(f64, f64)>>>;

pub struct PenCanvas {
    area: gtk::DrawingArea,
}

impl Implementation for PenCanvas {
    fn new(events: Events) -> Self {
        let area = gtk::DrawingArea::new();
        let points: Points = Rc::default();
        let events = Rc::new(events);
        let drag = gtk::GestureDrag::new();
        drag.connect_drag_begin({
            let (points, events) = (points.clone(), events.clone());
            move |_, x, y| {
                points.replace(vec![(x, y)]);
                events.emit_tracing(text(&points.borrow()));
            }
        });
        drag.connect_drag_update({
            let (points, events) = (points.clone(), events.clone());
            move |gesture, dx, dy| {
                let Some((x, y)) = gesture.start_point() else { return };
                points.borrow_mut().push((x + dx, y + dy));
                events.emit_tracing(text(&points.borrow()));
            }
        });
        drag.connect_drag_end({
            let events = events.clone();
            move |_, _, _| events.emit_traced(text(&points.borrow()))
        });
        area.add_controller(drag);
        // 右のボタンは、ペンの軸を2回たたいたのと同じに扱う
        let summon = gtk::GestureClick::builder().button(3).build();
        summon.connect_pressed({
            let events = events.clone();
            move |_, _, x, y| events.emit_summoned(text(&[(x, y)]))
        });
        area.add_controller(summon);
        // ボタンを押していない間は、ペンを紙に近づけているのと同じに扱う
        let near = gtk::EventControllerMotion::new();
        near.connect_motion({
            let events = events.clone();
            move |motion, x, y| {
                if !motion.current_event_state().contains(gtk::gdk::ModifierType::BUTTON1_MASK) {
                    events.emit_hovered(text(&[(x, y)]));
                }
            }
        });
        near.connect_leave(move |_| events.emit_hovered(String::new()));
        area.add_controller(near);
        Self { area }
    }

    fn widget(&self) -> gtk::Widget {
        self.area.clone().upcast()
    }

    fn update(&mut self, _: Props) {}
}

fn text(points: &[(f64, f64)]) -> String {
    points
        .iter()
        .map(|(x, y)| format!("{x:.1},{y:.1}"))
        .collect::<Vec<_>>()
        .join(" ")
}
