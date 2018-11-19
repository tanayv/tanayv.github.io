import React, {Component} from 'react';

class Card extends Component {

    render() {
        return (
            <div className="card">
                <div className="thumbnail"></div>
                <div className="info-text">
                    <p className="skillset">{this.props.data.skillset}</p>
                    <p className="heading">{this.props.data.heading}</p>
                    <p className="synopsis">{this.props.data.synopsis}</p>
                </div>
            </div>
        )
    }
}

export default Card